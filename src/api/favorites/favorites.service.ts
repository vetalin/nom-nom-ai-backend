import { HttpException, Inject, Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { FavoritesEntity } from './favorites.entity';
import { UserEntity } from '../user/user.entity';
import {
  DishRepositoryProvider,
  FavoritesRepositoryProvider,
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
    @Inject(DishRepositoryProvider)
    private readonly dishRepository: Repository<DishEntity>,
  ) {}

  async addFavorite(userId: string, dishId: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    const dish = await this.dishRepository.findOne({
      where: { id: dishId },
    });

    if (!dish) {
      throw new HttpException('Блюдо не найдено', 404);
    }

    const isFavoriteExists = await this.isFavoriteExists(userId, dishId);

    if (isFavoriteExists) {
      throw new HttpException('Блюдо уже добавлено в избранное', 400);
    }

    const favorite = this.favoritesRepository.create({ user, dish });
    await this.favoritesRepository.save(favorite);
  }

  async removeFavorite(userId: string, dishId: string): Promise<void> {
    await this.favoritesRepository.delete({
      user: { id: userId },
      dish: { id: dishId },
    });
  }

  async getFavoritesByUser(userId: string): Promise<FavoritesEntity[]> {
    return this.favoritesRepository.find({
      where: { user: { id: userId } },
      relations: ['dish'],
    });
  }

  isFavoriteExists(userId: string, dishId: string): Promise<boolean> {
    return this.favoritesRepository.exists({
      where: {
        user: { id: userId },
        dish: { id: dishId },
      },
    });
  }

  async getAllFavoriteDishes(userId: string): Promise<DishEntity[]> {
    const favorites = await this.favoritesRepository.find({
      where: { user: { id: userId } },
      relations: ['dish'],
    });

    return favorites.map((favorite) => favorite.dish);
  }
}
