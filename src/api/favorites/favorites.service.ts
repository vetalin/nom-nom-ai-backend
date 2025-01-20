import { HttpException, Inject, Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { FavoritesEntity } from './favorites.entity';
import { UserEntity } from '../user/user.entity';
import { RecipeEntity } from '../recipe/recipe.entity';
import {
  DishRepositoryProvider,
  FavoritesRepositoryProvider,
  RecipeRepositoryProvider,
  UserRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { DishEntity } from '../dish/dish.entity';

@Injectable()
export class FavoritesService {
  constructor(
    @Inject(FavoritesRepositoryProvider)
    private readonly favoritesRepository: Repository<FavoritesEntity>,
    @Inject(UserRepositoryProvider)
    private readonly userRepository: Repository<UserEntity>,
    @Inject(RecipeRepositoryProvider)
    private readonly recipeRepository: Repository<RecipeEntity>,
    @Inject(DishRepositoryProvider)
    private readonly dishRepository: Repository<DishEntity>,
  ) {}

  async addFavorite(userId: string, recipeId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    const recipe = await this.recipeRepository.findOne({
      where: { id: recipeId },
    });

    const isFavoriteExists = await this.isFavoriteExists(userId, recipeId);

    if (isFavoriteExists) {
      throw new HttpException('Favorite already exists', 400);
    }

    const favorite = this.favoritesRepository.create({ user, recipe });
    await this.favoritesRepository.save(favorite);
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

  isFavoriteExists(userId: string, recipeId: string): Promise<boolean> {
    return this.favoritesRepository.exists({
      where: {
        user: { id: userId },
        recipe: { id: recipeId },
      },
    });
  }

  async getAllFavoriteDishes(userId: string): Promise<DishEntity[]> {
    const favorites = await this.favoritesRepository.find({
      where: { user: { id: userId } },
      relations: ['recipe', 'recipe.dish'],
    });

    return favorites.map((favorite) => favorite.recipe.dish);
  }
}
