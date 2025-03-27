import { Injectable, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { DishEntity } from './dish.entity';
import { dishSystemPrompt } from './contants/dishSystemPrompt';
import {
  DishCompletionResponse,
  DishesResponse,
  dishesResponseSchema,
} from './types/dishCompletionResponse.type';
import { Observable, Observer } from 'rxjs';
import { DishStream } from './types/dishStream.type';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { GenerateDishImageJob } from './dish-image.processor';
import { Search } from '../mainSearch/entities/search.entity';
import { OpenAiService } from '@services/openai.service';
import { DishIdDto } from './types/dishId.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { RecipeEntity } from '../recipe/recipe.entity';
import { LoggerService } from '../../services/logger.service';
import { OpenAiMessage } from '@app/common/openAi.type';

@Injectable()
export class DishService {
  private logger: LoggerService;

  constructor(
    @InjectRepository(DishEntity)
    private dishRepository: Repository<DishEntity>,
    logger: LoggerService,
    @InjectQueue('dish-image-generation')
    private readonly imageGenerationQueue: Queue<GenerateDishImageJob>,
    private openAiService: OpenAiService,
  ) {
    this.logger = logger;
    this.logger.addContext('DishService');
    this.openAiService.setSystemPrompt(dishSystemPrompt);
  }

  async ensureDishTales(
    query: string,
    rewrite?: boolean,
    offset: number = 0,
    search?: Search,
  ) {
    if (rewrite) {
      this.logger.log('Rewrite flag is set, creating dish tales');
      return this.createAndSaveDishTales(query, search);
    }
    const createdDishTales = await this.dishRepository
      .createQueryBuilder('dish')
      .leftJoinAndSelect('dish.search', 'search')
      .where('search.text = :text', { text: query })
      .getMany();

    if (createdDishTales.length > offset + 4) {
      this.logger.log('Found existing dish tales in the database');
      return createdDishTales.slice(offset, offset + 4);
    }

    const dishTales = await this.createAndSaveDishTales(query, search);
    const allDishTales = [...createdDishTales, ...dishTales];
    return allDishTales.slice(offset, offset + 4);
  }

  async streamDishTales(
    search: Search,
    rewrite?: boolean,
    cursor?: string,
  ): Promise<Observable<DishStream>> {
    this.logger.log(
      `Starting streamDishTales with query: ${search.text}, rewrite: ${rewrite}, cursor: ${cursor}`,
    );

    // Проверяем, есть ли уже блюда для этого поиска
    const existingDishesCount = await this.dishRepository
      .createQueryBuilder('dish')
      .where('dish.search.id = :searchId', { searchId: search.id })
      .getCount();

    // Если это новый поиск (нет блюд) или запрошен rewrite
    if (existingDishesCount === 0 || rewrite) {
      return new Observable<DishStream>((observer) => {
        this.processStreamDishTales(observer, search, [], 4);
      });
    }

    if (!this.validateCursor(cursor)) {
      this.logger.warn(`Invalid cursor: ${cursor}. Ignoring cursor.`);
      cursor = null;
    }

    const olderDishes = await this.getOlderDishes(search, cursor);
    const newerDishes = await this.getNewerDishes(search, cursor);

    return new Observable<DishStream>((observer) => {
      const isEnough = this.processExistingDishes(observer, newerDishes);
      if (isEnough) {
        return;
      }
      this.processStreamDishTales(observer, search, olderDishes, 4);
    });
  }

  private getDishesQueryBuilder(search: Search) {
    return this.dishRepository
      .createQueryBuilder('dish')
      .where('dish.search.id = :searchId', { searchId: search.id })
      .orderBy('dish.createdAt', 'ASC');
  }

  private async getOlderDishes(
    search: Search,
    cursor: string,
  ): Promise<DishEntity[]> {
    const dishesQueryBuilder = this.getDishesQueryBuilder(search);
    if (cursor) {
      dishesQueryBuilder.andWhere('dish.createdAt < :cursor', { cursor });
    }
    return dishesQueryBuilder
      .orderBy('dish.createdAt', 'ASC')
      .take(4)
      .getMany();
  }

  private async getNewerDishes(
    search: Search,
    cursor: string,
  ): Promise<DishEntity[]> {
    const dishesQueryBuilder = this.getDishesQueryBuilder(search);
    if (cursor) {
      dishesQueryBuilder.andWhere('dish.createdAt >= :cursor', { cursor });
    }
    return dishesQueryBuilder.orderBy('dish.createdAt', 'ASC').getMany();
  }

  private validateCursor(cursor: string): boolean {
    if (!cursor) {
      return true;
    }
    return !isNaN(new Date(cursor).getTime());
  }

  private getCompletionMessages(
    existingDishes: DishEntity[],
    prompt: string,
  ): OpenAiMessage[] {
    if (existingDishes.length === 0) {
      return [];
    }

    return [
      {
        role: 'user',
        content: prompt,
      },
      {
        role: 'assistant',
        content: existingDishes.map((dish) => dish.title).join('\n'),
      },
      {
        role: 'user',
        content: `Предложи мне другие 4 блюда`,
      },
    ];
  }

  private async createDishCompletion(
    search: Search,
    existingDishes: DishEntity[],
  ) {
    this.logger.log('Requesting new dishes from AI');
    const prompt = this.getPrompt(search.text);
    const messages: OpenAiMessage[] = this.getCompletionMessages(
      existingDishes,
      prompt,
    );
    this.logger.log(`Sending prompt to AI: ${prompt}`);
    this.logger.log(`Messages: ${JSON.stringify(messages)}`);

    return this.openAiService.createCompletionStructureStream<DishesResponse>(
      prompt,
      dishesResponseSchema,
      'dishes',
      messages,
    );
  }

  private observerNext(
    observer: Observer<DishStream>,
    dish: DishEntity,
    index: number,
    nextCursor: string | null,
  ) {
    observer.next({
      index,
      dish,
      nextCursor,
    });
  }

  private observerComplete(observer: Observer<DishStream>) {
    observer.next({ dish: null, index: -1, done: true });
    observer.complete();
  }

  private pushDoneDishes(observer: Observer<DishStream>, dishes: DishEntity[]) {
    // Сортируем сохраненные блюда по createdAt в порядке возрастания (от старых к новым)
    dishes.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    for (const [index, dish] of dishes.entries()) {
      const nextCursor = index === 3 ? dishes[0].createdAt.toISOString() : null;
      this.observerNext(observer, dish, index, nextCursor);
    }
  }

  private getDishEntityFromDishData(
    dishData: DishCompletionResponse,
    search: Search,
  ) {
    const dishTale = new DishEntity();
    dishTale.title = dishData.title;
    dishTale.ingredients = dishData.ingredients;
    dishTale.calories = dishData.calories;
    dishTale.cookingTimeSeconds = dishData.cookingTimeSeconds;
    dishTale.difficultyLevel = dishData.difficultyLevel;
    dishTale.search = search;
    return dishTale;
  }

  private processExistingDishes(
    observer: Observer<DishStream>,
    existingDishes: DishEntity[],
  ) {
    if (existingDishes.length === 0) {
      return false;
    }

    this.logger.log(
      `Found ${existingDishes.length} existing dishes older than cursor`,
    );

    const dishesToReturn = existingDishes.slice(0, 20);

    this.pushDoneDishes(observer, dishesToReturn);

    if (existingDishes.length >= 20) {
      this.logger.log('Have enough existing dishes, finishing');
      this.observerComplete(observer);
      return true;
    }
    return false;
  }

  private async processStreamDishTales(
    observer: Observer<DishStream>,
    search: Search,
    olderDishes: DishEntity[],
    neededCount: number = 4,
  ) {
    // Получаем все существующие блюда для этого поиска
    const allExistingDishes = await this.dishRepository
      .createQueryBuilder('dish')
      .where('dish.search.id = :searchId', { searchId: search.id })
      .getMany();

    const { stream, finalCompletion } = await this.createDishCompletion(
      search,
      allExistingDishes,
    );

    let count = 0;

    this.logger.log(`Need ${neededCount} new dishes from AI`);

    stream.on('content.delta', async ({ parsed }) => {
      const dishesResponse = parsed as DishesResponse;
      if (!dishesResponse) {
        this.logger.warn('Received empty dishes array from AI');
        return;
      }
      const dishes = dishesResponse.dishes;

      if (!dishes || dishes.length === 0) {
        this.logger.warn('Received empty dishes array from AI');
        return;
      }
      if (count >= neededCount) {
        this.logger.log('Reached needed count of dishes');
        return this.observerComplete(observer);
      }

      dishes.map((dishData, index) => {
        if (count >= neededCount) return;

        try {
          const dishTale = this.getDishEntityFromDishData(dishData, search);
          this.observerNext(observer, dishTale, index, null);
        } catch (error) {
          this.logger.error('Error processing dish data:', error);
          this.logger.error('Problematic dish data:', { dishData });
        }
      });
    });

    stream.on('content.done', () => {
      this.logger.log(`Finished streaming dishes, generated ${count} dishes`);
    });

    stream.on('refusal.done', (error) => {
      this.logger.error('Error in stream processing:', error);
      observer.error(error);
    });

    const { dishes } = await finalCompletion();
    let savedDishes = [];

    for await (const [_, dishData] of dishes.entries()) {
      const dishTale = this.getDishEntityFromDishData(dishData, search);
      dishTale.imgUrl = await this.findDishImage(dishData.title);

      const savedDish = await this.dishRepository.save(dishTale);
      savedDishes.push(savedDish);

      if (!dishTale.imgUrl) {
        // Добавляем задачу в очередь для генерации изображения
        this.imageGenerationQueue.add('generate', {
          dishId: savedDish.id,
          dishTitle: savedDish.title,
        });
      }
    }

    this.pushDoneDishes(observer, savedDishes);
    this.observerComplete(observer);
  }

  async findDishImage(title: string): Promise<string | null> {
    const existingDish = await this.dishRepository.findOneBy({ title });
    if (existingDish?.imgUrl) {
      return existingDish.imgUrl;
    }
    return null;
  }

  async requestDishTales(query: string, search: Search): Promise<DishEntity[]> {
    const CSVDishTales = await this.requestDishesFromGpt(query);
    return this.convertObjectCompletionToDish(CSVDishTales.dishes, search);
  }

  private convertObjectCompletionToDish(
    dishTales: DishCompletionResponse[],
    search: Search,
  ): DishEntity[] {
    return dishTales.map(
      ({
        title,
        ingredients,
        calories,
        cookingTimeSeconds,
        difficultyLevel,
      }) => {
        const dishTale = new DishEntity();
        dishTale.title = title;
        dishTale.ingredients = ingredients;
        dishTale.calories = calories;
        dishTale.cookingTimeSeconds = cookingTimeSeconds;
        dishTale.difficultyLevel = difficultyLevel;
        dishTale.search = search;
        return dishTale;
      },
    );
  }

  requestDishesFromGpt(query: string) {
    return this.openAiService.createCompletionStructure<DishesResponse>(
      this.getPrompt(query),
      dishesResponseSchema,
      'dishes',
    );
  }

  getExistingTitles(createdDishTales: DishEntity[]): string[] {
    return createdDishTales.map((dish) => dish.title);
  }

  async createAndSaveDishTales(
    query: string,
    search?: Search,
  ): Promise<DishEntity[]> {
    const dishTales = await this.requestDishTales(query, search);
    this.logger.log('Saving dish tales to the database');
    const dishEntities = this.convertObjectCompletionToDish(dishTales, search);
    for await (const dishTale of dishEntities) {
      await this.dishRepository.save(dishTale);
    }
    return dishEntities;
  }

  getPrompt(query: string): string {
    return `
    Ты — кулинарный помощник, который предлагает блюда на основе пожеланий пользователя.

Твоя задача:
- Предложить ровно 4 разнообразных блюда, максимально соответствующих пожеланиям пользователя.
- Даже если пожелания узкие или специфические, обязательно предложи 4 варианта, проявляя креативность, но оставаясь в рамках запроса.
- Отдавай предпочтение простым в приготовлении, но интересным и разнообразным блюдам.
- Отвечай только на русском языке и избегай повторений.

Пожелания пользователя: ${query}
`;
  }

  async getDishById(id: string): Promise<DishEntity> {
    const dish = await this.dishRepository.findOneBy({ id });
    if (!dish) {
      throw new NotFoundException(`Блюдо с ID ${id} не найдено`);
    }
    return dish;
  }

  async getAllDishIds(): Promise<DishIdDto[]> {
    const dishes = await this.dishRepository
      .createQueryBuilder('dish')
      .select(['dish.id', 'dish.title', 'dish.imgUrl'])
      .getMany();

    return dishes.map(
      (dish) => new DishIdDto(dish.id, dish.title, dish.imgUrl),
    );
  }
}
