import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import {
  DishRepositoryProvider,
  RecipeRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { RecipeEntity } from './recipe.entity';
import { recipeSystemPrompt } from './constants/recipeSystemPrompt';
import { DishEntity } from '../dish/dish.entity';
import { RequestChatResponseDto } from './types/requestChatResponse.dto';
import { Observable } from 'rxjs';
import { MessageEvent } from '@nestjs/common';
import { z } from 'zod';
import { RecipeChatService } from './recipe-chat.service';
import { OpenAiService } from '../../services/openai.service';
import { InjectRepository } from '@nestjs/typeorm';
import { LoggerService } from '../../services/logger.service';

const RecipeSchema = z.object({
  content: z.string(),
});

@Injectable()
export class RecipeService {
  private logger: LoggerService;

  constructor(
    @InjectRepository(RecipeEntity)
    private recipeRepository: Repository<RecipeEntity>,
    @InjectRepository(DishEntity)
    private dishRepository: Repository<DishEntity>,
    private recipeChatService: RecipeChatService,
    private openAiService: OpenAiService,
    logger: LoggerService,
  ) {
    this.logger = logger;
    this.logger.addContext('RecipeService');
  }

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

    this.openAiService.setSystemPrompt(
      this.getSystemPromptForChatting(recipe.recipe),
    );

    return this.openAiService.createCompletion(message, messages);
  }

  private async createRecipeForDish(dish: DishEntity): Promise<RecipeEntity> {
    this.openAiService.setSystemPrompt(recipeSystemPrompt);
    this.logger.log(`Creating recipe for dish ${dish.title}`);
    const prompt = this.getPrompt(dish.title, dish.ingredients);
    const recipe = await this.openAiService.createCompletion(prompt);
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
    const format = this.openAiService.promptMarkdown();
    return `
    Я хочу приготовить блюдо под названием "${dishName}", оно состоит из ${dishIngredients}. Напиши мне рецепт.
    ${format}
    `;
  }

  async streamRecipeForDish(dishId: string): Promise<Observable<MessageEvent>> {
    const dish = await this.dishRepository.findOneBy({ id: dishId });

    if (!dish) {
      this.logger.error(`Dish with id ${dishId} not found`);
      throw new BadRequestException('Dish not found');
    }

    const existingRecipe = await this.recipeRepository.findOne({
      where: {
        dish: { id: dishId },
      },
    });

    if (existingRecipe) {
      return new Observable<MessageEvent>((subscriber) => {
        subscriber.next({
          data: {
            content: existingRecipe.recipe,
            isComplete: true,
            recipeId: existingRecipe.id,
          },
        });
        subscriber.next({
          event: 'done',
          data: 'complete',
        } as unknown as MessageEvent);
        subscriber.complete();
      });
    }

    this.openAiService.setSystemPrompt(recipeSystemPrompt);
    const prompt = this.getPrompt(dish.title, dish.ingredients);
    const abortController = new AbortController();
    const stream = await this.openAiService.createCompletionStream(
      prompt,
      [],
      abortController.signal,
    );
    let fullContent = '';

    return new Observable<MessageEvent>((subscriber) => {
      (async () => {
        try {
          for await (const chunk of stream as any) {
            const content = chunk.choices[0]?.delta?.content;
            if (content) {
              fullContent += content;
              subscriber.next({
                data: {
                  content,
                  isComplete: false,
                },
              });
            }
          }

          const savedRecipe = await this.recipeRepository.save({
            dish,
            recipe: fullContent,
          });

          subscriber.next({
            data: {
              content: savedRecipe.recipe,
              isComplete: true,
              recipeId: savedRecipe.id,
            },
          });
          subscriber.next({
            event: 'done',
            data: 'complete',
          } as unknown as MessageEvent);
          subscriber.complete();
        } catch (error) {
          this.logger.error('Error in recipe stream:', error);
          subscriber.error(error);
        }
      })();

      return () => {
        abortController.abort();
      };
    });
  }

  async streamChatMessage(
    { recipeId, messages, message }: RequestChatResponseDto,
    userId?: string,
  ): Promise<Observable<MessageEvent>> {
    const recipe = await this.recipeRepository.findOneBy({
      id: recipeId,
    });

    if (!recipe) {
      this.logger.error(`Recipe with id ${recipeId} not found`);
      throw new BadRequestException('Recipe not found');
    }

    this.openAiService.setSystemPrompt(
      this.getSystemPromptForChatting(recipe.recipe),
    );

    const abortController = new AbortController();
    const stream = await this.openAiService.createCompletionStream(
      message,
      messages,
      abortController.signal,
    );
    let fullContent = '';

    return new Observable<MessageEvent>((subscriber) => {
      (async () => {
        try {
          for await (const chunk of stream as any) {
            const content = chunk.choices[0]?.delta?.content;
            if (content) {
              fullContent += content;
              subscriber.next({
                data: {
                  content,
                  isComplete: false,
                },
              });
            }
          }

          subscriber.next({
            data: {
              content: fullContent,
              isComplete: true,
            },
          });

          if (userId) {
            await this.recipeChatService.saveMessage(
              userId,
              recipeId,
              message,
              fullContent,
            );
          }

          subscriber.next({
            event: 'done',
            data: 'complete',
          } as unknown as MessageEvent);
          subscriber.complete();
        } catch (error) {
          this.logger.error('Error in chat stream:', error);
          subscriber.error(error);
        }
      })();

      return () => {
        abortController.abort();
      };
    });
  }
}
