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
import { recipeCompletionResponseSchema } from './types/recipe.type';
import { RecipeCompletionResponse } from './types/recipe.type';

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

  async sendChatMessage(
    { recipeId, messages, message }: RequestChatResponseDto,
    userId?: string,
  ) {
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

    const completion = await this.openAiService.createCompletion(
      message,
      messages,
    );

    if (userId && userId !== 'vk') {
      await this.recipeChatService.saveMessage(
        userId,
        recipeId,
        message,
        completion,
      );
    }

    return completion;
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
    return `
    Ты — профессиональный повар и кулинарный редактор.

Пользователь хочет приготовить блюдо под названием "${dishName}". Вот список ингредиентов, из которых оно состоит: ${dishIngredients}.

Твоя задача — составить подробный, понятный и последовательный рецепт на русском языке.

Структура ответа:
1. Список ингредиентов с точным количеством и граммовками.
2. Подробная пошаговая инструкция.
3. (Необязательно) Краткий совет по подаче или лайфхак в конце.

Правила:
- Не выдумывай экзотических техник или сложных процессов — рецепт должен быть доступен большинству пользователей.
- Пиши дружелюбным, понятным и живым языком, но без лишней «воды».

Отвечай только на русском языке.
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
            recipe: existingRecipe.recipe,
            ingredients: existingRecipe.ingredients,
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
    const { stream, finalCompletion } =
      await this.openAiService.createCompletionStructureStream<RecipeCompletionResponse>(
        prompt,
        recipeCompletionResponseSchema,
        'recipe',
      );

    return new Observable<MessageEvent>((subscriber) => {
      (async () => {
        try {
          stream.on('content.delta', (chunk) => {
            subscriber.next({
              data: {
                recipe: chunk.parsed.recipe,
                ingredients: chunk.parsed.ingredients,
              },
            });
          });

          const { recipe, ingredients } = await finalCompletion();

          const savedRecipe = await this.recipeRepository.save({
            dish,
            recipe,
            ingredients,
          });

          subscriber.next({
            data: {
              recipe,
              ingredients,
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
                  role: 'assistant',
                },
              });
            }
          }

          subscriber.next({
            data: {
              content: fullContent,
              role: 'assistant',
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
