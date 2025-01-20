import { Module } from '@nestjs/common';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import { FavoritesEntity } from './favorites.entity';
import {
  DishRepositoryProvider,
  FavoritesRepositoryProvider,
  RecipeRepositoryProvider,
  UserRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { FavoritesService } from './favorites.service';
import { UserEntity } from '../user/user.entity';
import { RecipeEntity } from '../recipe/recipe.entity';
import { FavoritesController } from './favorites.controller';
import { DishEntity } from '../dish/dish.entity';

@Module({
  controllers: [FavoritesController],
  providers: [
    createRepositoryProvider(FavoritesEntity, FavoritesRepositoryProvider),
    createRepositoryProvider(UserEntity, UserRepositoryProvider),
    createRepositoryProvider(RecipeEntity, RecipeRepositoryProvider),
    createRepositoryProvider(DishEntity, DishRepositoryProvider),
    FavoritesService,
  ],
  exports: [FavoritesService],
})
export class FavoritesModule {}
