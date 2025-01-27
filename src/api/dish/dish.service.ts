import { Inject, Injectable, Logger } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { Repository } from 'typeorm';
import { DishEntity } from './dish.entity';
import { DishRepositoryProvider } from '../../constants/repositoriesProviders';
import { dishSystemPrompt } from './contants/dishSystemPrompt';
import { parseString as csvParse } from '@fast-csv/parse';
import {
  DishCompletionResponse,
  DishesResponse,
  dishesResponseSchema,
} from './types/dishCompletionResponse.type';

@Injectable()
export class DishService {
  private logger = new Logger('DishService');

  constructor(
    @Inject(DishRepositoryProvider)
    private dishRepository: Repository<DishEntity>,
    private chatGptService: ChatGptService,
  ) {
    this.chatGptService.setSystemPrompt(dishSystemPrompt);
  }

  async ensureDishTales(query: string, rewrite?: boolean, offset: number = 0) {
    if (rewrite) {
      this.logger.log('Rewrite flag is set, creating dish tales');
      return this.createAndSaveDishTales(query);
    }
    const createdDishTales = await this.dishRepository.findBy({
      query,
    });

    if (createdDishTales.length > offset + 4) {
      this.logger.log('Found existing dish tales in the database');
      return createdDishTales.slice(offset, offset + 4);
    }

    const existingTitles = this.getExistingTitles(createdDishTales);
    const dishTales = await this.createAndSaveDishTales(query, existingTitles);
    const allDishTales = [...createdDishTales, ...dishTales];
    return allDishTales.slice(offset, offset + 4);
  }

  async *streamDishTales(query: string, rewrite?: boolean) {
    this.logger.log(
      `Starting streamDishTales with query: ${query}, rewrite: ${rewrite}`,
    );

    if (!rewrite) {
      const existingDishes = await this.dishRepository.findBy({ query });
      this.logger.log(`Found ${existingDishes.length} existing dishes`);

      // Отдаем существующие блюда первыми
      for (const dish of existingDishes.slice(0, 4)) {
        this.logger.log(`Yielding existing dish: ${dish.title}`);
        yield dish;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      if (existingDishes.length >= 4) {
        this.logger.log('Have enough existing dishes, finishing');
        return;
      }
    }

    this.logger.log('Requesting new dishes from AI');
    // Запрашиваем новые блюда из AI
    const prompt = this.getPrompt(query, []);
    this.logger.log(`Sending prompt to AI: ${prompt}`);

    const stream =
      this.chatGptService.createCompletionStructureStream<DishesResponse>(
        prompt,
        dishesResponseSchema,
        'dishes',
      );

    let count = 0;
    const neededCount = rewrite
      ? 4
      : 4 - (await this.dishRepository.count({ where: { query } }));

    this.logger.log(`Need ${neededCount} new dishes from AI`);

    try {
      for await (const response of stream) {
        this.logger.log('Received response from AI:', response);
        if (count >= neededCount) {
          this.logger.log('Reached needed count of dishes');
          break;
        }

        if (!response.dishes || response.dishes.length === 0) {
          this.logger.warn('Received empty dishes array from AI');
          continue;
        }

        for (const dishData of response.dishes) {
          if (count >= neededCount) break;

          try {
            const dishTale = new DishEntity();
            dishTale.title = dishData.title;
            dishTale.ingredients = dishData.ingredients;
            dishTale.calories = dishData.calories;
            dishTale.cookingTimeSeconds = dishData.cookingTimeSeconds;
            dishTale.difficultyLevel = dishData.difficultyLevel;
            dishTale.query = query;

            await this.dishRepository.save(dishTale);
            this.logger.log(`Yielding new dish from AI: ${dishTale.title}`);
            yield dishTale;
            count++;
            await new Promise((resolve) => setTimeout(resolve, 100));
          } catch (error) {
            this.logger.error('Error processing dish data:', error);
            this.logger.error('Problematic dish data:', dishData);
          }
        }
      }
    } catch (error) {
      this.logger.error('Error in stream processing:', error);
      throw error;
    }

    this.logger.log(`Finished streaming dishes, generated ${count} dishes`);
  }

  private async requestDishTales(
    query: string,
    existingTitles: string[] = [],
  ): Promise<DishEntity[]> {
    const CSVDishTales = await this.requestDishesFromGpt(query, existingTitles);
    return this.convertObjectCompletionToDish(CSVDishTales.dishes);
  }

  private convertObjectCompletionToDish(
    dishTales: DishCompletionResponse[],
  ): DishEntity[] | PromiseLike<DishEntity[]> {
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
        return dishTale;
      },
    );
  }

  private requestDishesFromGpt(query: string, existingTitles: string[] = []) {
    return this.chatGptService.createCompletionStructure<DishesResponse>(
      this.getPrompt(query, existingTitles),
      dishesResponseSchema,
      'dishes',
    );
  }

  private getExistingTitles(createdDishTales: DishEntity[]): string[] {
    return createdDishTales.map((dish) => dish.title);
  }

  private async createAndSaveDishTales(
    query: string,
    existingTitles?: string[],
  ): Promise<DishEntity[]> {
    const dishTales = await this.requestDishTales(query, existingTitles);
    this.logger.log('Saving dish tales to the database');
    for await (const dishTale of dishTales) {
      dishTale.query = query;
      await this.dishRepository.save(dishTale);
    }
    return dishTales;
  }

  private trimQuotes(str: string): string {
    return str.replace(/^"|"$/g, '');
  }

  private isHasBlockquote(row: string): boolean {
    return row.includes('`');
  }

  private isValidRow(row: string[]): boolean {
    return !row.some(this.isHasBlockquote);
  }

  private parseCsv(completions: string): Promise<string[][]> {
    return new Promise((resolve, reject) => {
      const rows = [];
      csvParse(completions, {
        headers: false,
        ignoreEmpty: true,
        trim: true,
      })
        .on('data', (row: string[]) => {
          if (this.isValidRow(row)) {
            rows.push(row);
          }
        })
        .on('end', () => {
          resolve(rows);
        })
        .on('error', reject);
    });
  }

  private async convertCompletionsToDish(
    completions: string,
  ): Promise<DishEntity[]> {
    try {
      const dishTales: DishEntity[] = [];
      const rows = await this.parseCsv(completions);
      for (const [title, ingredients] of rows) {
        const dishTale = new DishEntity();
        dishTale.title = title;
        dishTale.ingredients = this.trimQuotes(ingredients);
        dishTales.push(dishTale);
      }
      return dishTales;
    } catch (error) {
      this.logger.error(error);
      this.logger.warn('Failed to parse CSV completions');
      this.logger.warn({ completions });
      return [];
    }
  }

  private getPrompt(query: string, existingTitles: string[] = []): string {
    const excludePrompt =
      existingTitles.length > 0
        ? `\nНе предлагай следующие блюда, так как они уже были предложены ранее:\n${existingTitles.join(
            ', ',
          )}`
        : '';

    return `
    Я хочу приготовить еду, но не могу определиться с выбором. 
    Напиши мне варианты блюд, которые я могу приготовить, основываясь на следующих требованиях:
    ${query}${excludePrompt}
    ${this.chatGptService.promptMaxCount(4)}
    ${this.chatGptService.promptLanguage('русский')}
    в поле ingredients не должно быть граммовок, только ингредиенты
    difficultyLevel - уровень сложности приготовления блюда от 1 до 5, где 1 - это очень легко, а 5 - это невероятно сложно.
    `;
  }
}
