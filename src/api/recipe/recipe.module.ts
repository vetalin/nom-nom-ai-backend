import { Module } from '@nestjs/common';
import { RecipeController } from './recipe.controller';
import { RecipeService } from './recipe.service';
import { ChatGptService } from '../../services/chatgpt.service';
import { RecipeChatController } from './recipe-chat.controller';
import { RecipeChatService } from './recipe-chat.service';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import { RecipeEntity } from './recipe.entity';
import {
  DishRepositoryProvider,
  RecipeChatRepositoryProvider,
  RecipeRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { DishEntity } from '../dish/dish.entity';
import { FavoritesModule } from '../favorites/favorites.module';
import { AuthModule } from '../auth/auth.module';
import { RecipeChatEntity } from './recipe-chat.entity';
import { UserEntity } from '../user/user.entity';
import { UserRepositoryProvider } from '../../constants/repositoriesProviders';

@Module({
  imports: [FavoritesModule, AuthModule],
  controllers: [RecipeController, RecipeChatController],
  providers: [
    createRepositoryProvider(RecipeEntity, RecipeRepositoryProvider),
    createRepositoryProvider(DishEntity, DishRepositoryProvider),
    createRepositoryProvider(RecipeChatEntity, RecipeChatRepositoryProvider),
    createRepositoryProvider(UserEntity, UserRepositoryProvider),
    RecipeService,
    ChatGptService,
    RecipeChatService,
  ],
  exports: [RecipeService],
})
export class RecipeModule {}
