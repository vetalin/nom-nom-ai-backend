import { Inject, Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { RecipeChatEntity } from './recipe-chat.entity';
import {
  RecipeChatRepositoryProvider,
  RecipeRepositoryProvider,
  UserRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { RecipeEntity } from './recipe.entity';
import { UserEntity } from '../user/user.entity';

@Injectable()
export class RecipeChatService {
  constructor(
    @Inject(RecipeChatRepositoryProvider)
    private recipeChatRepository: Repository<RecipeChatEntity>,
    @Inject(UserRepositoryProvider)
    private userRepository: Repository<UserEntity>,
    @Inject(RecipeRepositoryProvider)
    private recipeRepository: Repository<RecipeEntity>,
  ) {}

  async getChatByUserAndRecipe(
    userId: string,
    recipeId: string,
  ): Promise<RecipeChatEntity> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    const recipe = await this.recipeRepository.findOne({
      where: { id: recipeId },
    });

    if (!user || !recipe) {
      throw new Error('User or recipe not found');
    }

    let chat = await this.recipeChatRepository.findOne({
      where: {
        user: { id: userId },
        recipe: { id: recipeId },
      },
      relations: ['user', 'recipe'],
    });

    if (!chat) {
      chat = this.recipeChatRepository.create({
        user,
        recipe,
        messages: [],
      });
      await this.recipeChatRepository.save(chat);
    }

    return chat;
  }

  async saveMessage(
    userId: string,
    recipeId: string,
    userMessage: string,
    assistantMessage: string,
  ): Promise<RecipeChatEntity> {
    let chat = await this.getChatByUserAndRecipe(userId, recipeId);

    chat.messages.push(
      { role: 'user', content: userMessage },
      { role: 'assistant', content: assistantMessage },
    );

    return this.recipeChatRepository.save(chat);
  }
}
