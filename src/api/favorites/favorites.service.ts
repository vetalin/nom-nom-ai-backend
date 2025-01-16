import { Inject, Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { FavoritesEntity } from './favorites.entity';
import { UserEntity } from '../user/user.entity';
import { RecipeEntity } from '../recipe/recipe.entity';
import {
  FavoritesRepositoryProvider,
  RecipeRepositoryProvider,
  UserRepositoryProvider,
} from '../../constants/repositoriesProviders';

@Injectable()
export class FavoritesService {
  constructor(
    @Inject(FavoritesRepositoryProvider)
    private readonly favoritesRepository: Repository<FavoritesEntity>,
    @Inject(UserRepositoryProvider)
    private readonly userRepository: Repository<UserEntity>,
    @Inject(RecipeRepositoryProvider)
    private readonly recipeRepository: Repository<RecipeEntity>,
  ) {}

  async addFavorite(
    userId: string,
    recipeId: string,
  ): Promise<FavoritesEntity> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    const recipe = await this.recipeRepository.findOne({
      where: { id: recipeId },
    });

    const favorite = this.favoritesRepository.create({ user, recipe });
    return this.favoritesRepository.save(favorite);
  }

  async removeFavorite(userId: string, recipeId: string): Promise<void> {
    await this.favoritesRepository.delete({
      user: { id: userId },
      recipe: { id: recipeId },
    });
  }

  async getFavoritesByUser(userId: string): Promise<FavoritesEntity[]> {
    return this.favoritesRepository.find({
      where: { user: { id: userId } },
      relations: ['recipe'],
    });
  }
}
