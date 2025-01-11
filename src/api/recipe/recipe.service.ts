import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { Repository } from 'typeorm';
import {
  DishRepositoryProvider,
  RecipeRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { RecipeEntity } from './recipe.entity';
import { recipeSystemPrompt } from './constants/recipeSystemPrompt';
import { DishEntity } from '../dish/dish.entity';
import { RequestChatResponseDto } from './types/requestChatResponse.dto';

@Injectable()
export class RecipeService {
  private logger = new Logger('RecipeService');

  constructor(
    @Inject(RecipeRepositoryProvider)
    private recipeRepository: Repository<RecipeEntity>,
    @Inject(DishRepositoryProvider)
    private dishRepository: Repository<DishEntity>,
    private chatGptService: ChatGptService,
  ) {}

  async ensureRecipeForDish(dishId: string): Promise<RecipeEntity> {
    const dish = await this.dishRepository.findOneBy({ id: dishId });

    if (!dish) {
      this.logger.error(`Dish with id ${dishId} not found`);
      throw new BadRequestException('Dish not found');
    }

    const recipe = await this.recipeRepository.findOne({
      where: {
        dish: { id: dishId },
      },
    });
    if (recipe) {
      this.logger.log(`Recipe for dish ${dish.title} already exists`);
      return recipe;
    }

    return this.createRecipeForDish(dish);
  }

  async sendChatMessage({
    recipeId,
    messages,
    message,
  }: RequestChatResponseDto) {
    const recipe = await this.recipeRepository.findOneBy({
      id: recipeId,
    });

    if (!recipe) {
      this.logger.error(`Recipe with id ${recipeId} not found`);
      throw new BadRequestException('Recipe not found');
    }

    this.chatGptService.setSystemPrompt(
      this.getSystemPromptForChatting(recipe.recipe),
    );

    return this.chatGptService.createCompletion(message, messages);
  }

  private async createRecipeForDish(dish: DishEntity): Promise<RecipeEntity> {
    this.chatGptService.setSystemPrompt(recipeSystemPrompt);
    this.logger.log(`Creating recipe for dish ${dish.title}`);
    const prompt = this.getPrompt(dish.title, dish.ingredients);
    const recipe = await this.chatGptService.createCompletion(prompt);
    this.logger.log(`Recipe for dish ${dish.title} created`);
    this.logger.debug(recipe);
    return this.recipeRepository.save({
      dish,
      recipe,
    });
  }

  private getSystemPromptForChatting(recipe: string): string {
    return `
    Ты - шеф-повар и кулинарный эксперт. Для пользователя ты написал следующий рецепт:
    ${recipe}
    
    У пользователя возникли вопросы или пожелания, ответь на них
    `;
  }

  private getPrompt(dishName: string, dishIngredients: string): string {
    const format = this.chatGptService.promptMarkdown();
    return `
    Я хочу приготовить блюдо под названием "${dishName}", оно состоит из ${dishIngredients}. Напиши мне рецепт.
    ${format}
    `;
  }
}
