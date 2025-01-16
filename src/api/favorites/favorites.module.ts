import { Module } from '@nestjs/common';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import { FavoritesEntity } from './favorites.entity';
import {
  FavoritesRepositoryProvider,
  RecipeRepositoryProvider,
  UserRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { FavoritesService } from './favorites.service';
import { UserEntity } from '../user/user.entity';
import { RecipeEntity } from '../recipe/recipe.entity';

@Module({
  controllers: [],
  providers: [
    createRepositoryProvider(FavoritesEntity, FavoritesRepositoryProvider),
    createRepositoryProvider(UserEntity, UserRepositoryProvider),
    createRepositoryProvider(RecipeEntity, RecipeRepositoryProvider),
    FavoritesService,
  ],
  exports: [FavoritesService],
})
export class FavoritesModule {}
