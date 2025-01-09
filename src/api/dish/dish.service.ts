import { Inject, Injectable, Logger } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { Repository } from 'typeorm';
import { DishEntity } from './dish.entity';
import { DishRepositoryProvider } from '../../constants/repositoriesProviders';
import { dishSystemPrompt } from './contants/dishSystemPrompt';
import { parseString, parseString as csvParse } from '@fast-csv/parse';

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

  async requestDishTales(query: string): Promise<DishEntity[]> {
    const CSVDishTales = await this.requestDishesFromGpt(query);
    return this.convertCompletionsToDish(CSVDishTales);
  }

  requestDishesFromGpt(query: string) {
    return this.chatGptService.createCompletion(this.getPrompt(query));
  }

  async ensureDishTales(query: string, rewrite?: boolean) {
    if (rewrite) {
      this.logger.log('Rewrite flag is set, creating dish tales');
    }
    const createdDishTales = await this.dishRepository.findBy({
      query,
    });

    if (createdDishTales.length > 0 && !rewrite) {
      this.logger.log('Found existing dish tales in the database');
      return createdDishTales;
    }

    const dishTales = await this.requestDishTales(query);
    this.logger.log('Saving dish tales to the database');
    this.logger.log({ dishTales });
    dishTales.forEach((dishTale) => {
      dishTale.query = query;
      this.dishRepository.save(dishTale);
    });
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

  private getPrompt(query: string): string {
    const csvFormat = this.chatGptService.promptCsv(
      'Яичница,"помидоры, сыр, яйца"',
    );
    const columns = this.chatGptService.promptColumns(
      'Название блюда',
      'Ингридиенты, из которых состоит блюдо',
    );

    return `
    Я хочу приготовить еду, но не могу определиться с выбором. 
    Напиши мне варианты блюд, которые я могу приготовить, основываясь на следующих требованиях:
    ${query}
    
    ${csvFormat}
    ${columns}
    `;
  }
}
