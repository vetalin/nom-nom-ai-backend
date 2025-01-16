import { Module } from '@nestjs/common';
import { RecipeController } from './recipe.controller';
import { ChatGptService } from '../../services/chatgpt.service';
import { RecipeService } from './recipe.service';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import { RecipeEntity } from './recipe.entity';
import {
  DishRepositoryProvider,
  RecipeRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { DishEntity } from '../dish/dish.entity';
import { FavoritesService } from '../favorites/favorites.service';
import { FavoritesModule } from '../favorites/favorites.module';

@Module({
  controllers: [RecipeController],
  providers: [
    createRepositoryProvider(RecipeEntity, RecipeRepositoryProvider),
    createRepositoryProvider(DishEntity, DishRepositoryProvider),
    RecipeService,
    ChatGptService,
  ],
  imports: [FavoritesModule],
})
export class RecipeModule {}
