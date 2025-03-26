import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { DishEntity } from './dish.entity';
import { DishRepositoryProvider } from '@constants/repositoriesProviders';
import { dishSystemPrompt } from './contants/dishSystemPrompt';
import {
  DishCompletionResponse,
  dishCompletionResponseSchema,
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
    @InjectRepository(RecipeEntity)
    private recipeRepository: Repository<RecipeEntity>,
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
    rewrite?: boolean,
    search?: Search,
    cursor?: string,
  ): Promise<Observable<DishStream>> {
    this.logger.log(
      `Starting streamDishTales with query: ${search.text}, rewrite: ${rewrite}, cursor: ${cursor}`,
    );

    return new Observable<DishStream>((observer) => {
      this.processDishTales(observer, rewrite, search, cursor);
    });
  }

  async processDishTales(
    observer: Observer<DishStream>,
    rewrite?: boolean,
    search?: Search,
    cursor?: string,
  ) {
    let dishesQueryBuilder = await this.dishRepository
      .createQueryBuilder('dish')
      .where('dish.search.id = :searchId', { searchId: search.id })
      .orderBy('dish.createdAt', 'DESC');

    let afterCursorQB;
    let beforeCursorQB;

    // Проверяем, является ли cursor валидной датой
    let isValidDate = false;
    let cursorDate: Date = null;

    if (cursor) {
      try {
        cursorDate = new Date(cursor);
        // Проверяем, что дата действительно валидная
        isValidDate = !isNaN(cursorDate.getTime());

        if (isValidDate) {
          this.logger.log(`Valid date cursor: ${cursorDate.toISOString()}`);

          afterCursorQB = this.dishRepository
            .createQueryBuilder('dish')
            .where('dish.search.id = :searchId', { searchId: search.id })
            .andWhere('dish.createdAt >= :cursor', { cursor: cursorDate })
            .orderBy('dish.createdAt', 'DESC');

          beforeCursorQB = this.dishRepository
            .createQueryBuilder('dish')
            .where('dish.search.id = :searchId', { searchId: search.id })
            .andWhere('dish.createdAt < :cursor', { cursor: cursorDate })
            .orderBy('dish.createdAt', 'DESC');
        } else {
          this.logger.warn(`Invalid date cursor: ${cursor}. Ignoring cursor.`);
        }
      } catch (error) {
        this.logger.error(`Error parsing cursor as date: ${cursor}`, error);
      }
    }

    // Если cursor не валидная дата, используем обычный запрос
    const existingDishes = isValidDate
      ? (await afterCursorQB?.getMany()) || []
      : await dishesQueryBuilder.getMany();

    const renderedDishes = isValidDate
      ? (await beforeCursorQB?.getMany()) || []
      : [];

    if (!rewrite) {
      this.logger.log(
        `Found ${existingDishes.length} existing dishes after cursor`,
      );

      const dishesToReturn = existingDishes.slice(0, 4);
      for (const [index, dish] of dishesToReturn.entries()) {
        this.logger.log(`Yielding existing dish: ${dish.title}`);
        observer.next({
          index: index,
          dish,
          nextCursor:
            index === 3 && existingDishes.length > 4
              ? existingDishes[3].createdAt.toISOString()
              : null,
        });
      }

      if (existingDishes.length >= 4) {
        this.logger.log('Have enough existing dishes, finishing');
        observer.next({ dish: null, index: -1, done: true });
        observer.complete();
        return;
      }
    }

    this.logger.log('Requesting new dishes from AI');
    const prompt = this.getPrompt(search.text);
    const messages: OpenAiMessage[] =
      renderedDishes.length > 0
        ? [
            {
              role: 'user',
              content: prompt,
            },
            {
              role: 'assistant',
              content: renderedDishes.map((dish) => dish.title).join('\n'),
            },
            {
              role: 'user',
              content: `Предложи мне другие 4 блюда`,
            },
          ]
        : [];
    this.logger.log(`Sending prompt to AI: ${prompt}`);
    this.logger.log(`Messages: ${JSON.stringify(messages)}`);

    const { stream, finalCompletion } =
      await this.openAiService.createCompletionStructureStream<DishesResponse>(
        prompt,
        dishesResponseSchema,
        'dishes',
        messages,
      );

    let count = 0;
    const neededCount = rewrite ? 4 : 4 - existingDishes.length;

    this.logger.log(`Need ${neededCount} new dishes from AI`);

    stream.on('content.delta', async ({ parsed }) => {
      const dishesResponse = parsed as DishesResponse;
      if (!dishesResponse) {
        this.logger.warn('Received empty dishes array from AI');
        return;
      }
      const dishes = dishesResponse.dishes;
      if (count >= neededCount) {
        this.logger.log('Reached needed count of dishes');
        observer.next({ dish: null, index: -1, done: true });
        observer.complete();
        return;
      }

      if (!dishes || dishes.length === 0) {
        this.logger.warn('Received empty dishes array from AI');
        return;
      }

      dishes.map((dishData, index) => {
        if (count >= neededCount) return;

        try {
          const dishTale = new DishEntity();
          dishTale.title = dishData.title;
          dishTale.ingredients = dishData.ingredients;
          dishTale.calories = dishData.calories;
          dishTale.cookingTimeSeconds = dishData.cookingTimeSeconds;
          dishTale.difficultyLevel = dishData.difficultyLevel;
          if (search) {
            dishTale.search = search;
          }
          observer.next({
            index,
            dish: dishTale,
            nextCursor: null,
          });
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
    for await (const [index, dishData] of dishes.entries()) {
      const dishTale = new DishEntity();
      dishTale.title = dishData.title;
      dishTale.ingredients = dishData.ingredients;
      dishTale.calories = dishData.calories;
      dishTale.cookingTimeSeconds = dishData.cookingTimeSeconds;
      dishTale.difficultyLevel = dishData.difficultyLevel;
      dishTale.imgUrl = await this.findDishImage(dishData.title);
      if (search) {
        dishTale.search = search;
      }

      const savedDish = await this.dishRepository.save(dishTale);

      if (!dishTale.imgUrl) {
        // Добавляем задачу в очередь для генерации изображения
        this.imageGenerationQueue.add('generate', {
          dishId: savedDish.id,
          dishTitle: savedDish.title,
        });
      }

      observer.next({ index, dish: savedDish });
    }
    observer.next({ dish: null, index: -1, done: true });
    observer.complete();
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
