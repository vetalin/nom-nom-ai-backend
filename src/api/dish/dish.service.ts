import { Inject, Injectable, Logger } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { Repository } from 'typeorm';
import { DishEntity } from './dish.entity';
import { DishRepositoryProvider } from '../../constants/repositoriesProviders';

@Injectable()
export class DishService {
  private logger = new Logger('DishService');

  constructor(
    @Inject(DishRepositoryProvider)
    private dishRepository: Repository<DishEntity>,
    private chatGptService: ChatGptService,
  ) {}

  async requestDishTales(query: string): Promise<DishEntity[]> {
    const CSVDishTales = await this.requestDishesFromGpt(query);
    return this.parseCsv(CSVDishTales);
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

  private parseCsv(completions: string): DishEntity[] {
    const dishTales: DishEntity[] = [];
    const rows = completions.split('\n').filter((row) => row.trim() !== '');
    for (const row of rows) {
      const [title, ingredients] = row.split(',');
      const dishTale = new DishEntity();
      dishTale.title = title;
      dishTale.ingredients = this.trimQuotes(ingredients);
      dishTales.push(dishTale);
    }
    return dishTales;
  }

  private getPrompt(query: string): string {
    const csvFormat = this.chatGptService.promptCsv(
      'Яичница,"помидоры, сыр, яйца"',
    );
    const columns = this.chatGptService.promptColumns(
      'Название блюда',
      'Ингридиенты',
    );

    return `
    Я хочу приготовить еду, но не могу определиться с выбором. 
    Помоги мне, дай рецепты блюд на основе следующих требований:
    ${query}
    
    ${csvFormat}
    ${columns}
    `;
  }
}
