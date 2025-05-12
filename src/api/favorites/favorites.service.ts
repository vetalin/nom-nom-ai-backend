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
      throw new HttpException('Dish not found', 404);
    }

    const isFavoriteExists = await this.isFavoriteExists(userId, dishId);

    if (isFavoriteExists) {
      throw new HttpException('Dish already added to favorites', 400);
    }

    const favorite = this.favoritesRepository.create({ user, dish });
    await this.favoritesRepository.save(favorite);
  }

  async removeFavorite(userId: string, dishId: string): Promise<void> {
    const favoriteToRemove = await this.favoritesRepository.findOne({
      where: {
        user: { id: userId },
        dish: { id: dishId },
      },
      relations: ['user', 'dish'],
    });

    if (favoriteToRemove) {
      await this.favoritesRepository.remove(favoriteToRemove);
    }
  }

  async getFavoritesByUser(userId: string): Promise<FavoritesEntity[]> {
    return this.favoritesRepository.find({
      where: { user: { id: userId } },
      relations: { dish: true },
    });
  }

  async isFavoriteExists(userId: string, dishId: string): Promise<boolean> {
    const favorite = await this.favoritesRepository.findOne({
      where: {
        user: { id: userId },
        dish: { id: dishId },
      },
    });
    return !!favorite;
  }

  async getAllFavoriteDishes(userId: string): Promise<DishEntity[]> {
    const favorites = await this.favoritesRepository.find({
      where: { user: { id: userId } },
      relations: { dish: true },
    });

    return favorites.map((favorite) => favorite.dish);
  }

  async getFavoriteDishesWithPagination(
    userId: string,
    limit: number = 10,
    cursor?: string,
  ): Promise<{ dishes: DishEntity[]; nextCursor: string | null }> {
    // Create base query
    const queryBuilder = this.favoritesRepository
      .createQueryBuilder('favorites')
      .innerJoinAndSelect('favorites.dish', 'dish')
      .where('favorites.user.id = :userId', { userId })
      .orderBy('favorites.createdAt', 'DESC') // Sorting by date added to favorites
      .take(limit + 1); // Take 1 more to determine next cursor

    // If cursor is specified, add condition for pagination
    if (cursor) {
      try {
        const decodedCursor = Buffer.from(cursor, 'base64').toString('utf-8');
        const [createdAt, dishId] = decodedCursor.split('_');

        queryBuilder.andWhere(
          '(favorites.createdAt < :createdAt OR (favorites.createdAt = :createdAt AND dish.id < :dishId))',
          {
            createdAt: new Date(createdAt),
            dishId,
          },
        );
      } catch (error) {
        throw new HttpException('Invalid cursor format', 400);
      }
    }

    try {
      // Get results
      const favorites = await queryBuilder.getMany();

      // Determine if there's a next page
      const hasNextPage = favorites.length > limit;

      // If there's a next page, remove the last item
      if (hasNextPage) {
        favorites.pop();
      }

      // Get dishes
      const dishes = favorites.map((favorite) => favorite.dish);

      // Create cursor for next page
      let nextCursor = null;
      if (hasNextPage && favorites.length > 0) {
        const lastFavorite = favorites[favorites.length - 1];
        nextCursor = Buffer.from(
          `${lastFavorite.createdAt.toISOString()}_${lastFavorite.dish.id}`,
        ).toString('base64');
      }

      return { dishes, nextCursor };
    } catch (error) {
      console.error('Error getting favorite dishes with pagination:', error);

      // Alternative approach without using queryBuilder
      const favorites = await this.favoritesRepository.find({
        where: { user: { id: userId } },
        relations: ['dish'],
        order: { createdAt: 'DESC' },
        take: limit,
      });

      const dishes = favorites.map((favorite) => favorite.dish);
      return { dishes, nextCursor: null };
    }
  }

  async searchFavoriteDishes(
    userId: string,
    searchTerm: string,
    limit: number = 10,
    cursor?: string,
  ): Promise<{ dishes: DishEntity[]; nextCursor: string | null }> {
    // Create base query
    const queryBuilder = this.favoritesRepository
      .createQueryBuilder('favorites')
      .innerJoinAndSelect('favorites.dish', 'dish')
      .where('favorites.user.id = :userId', { userId })
      .andWhere(
        '(LOWER(dish.title) LIKE LOWER(:searchTerm) OR LOWER(dish.ingredients) LIKE LOWER(:searchTerm))',
        { searchTerm: `%${searchTerm}%` },
      )
      .orderBy('favorites.createdAt', 'DESC')
      .take(limit + 1);

    // If cursor is specified, add condition for pagination
    if (cursor) {
      try {
        const decodedCursor = Buffer.from(cursor, 'base64').toString('utf-8');
        const [createdAt, dishId] = decodedCursor.split('_');

        queryBuilder.andWhere(
          '(favorites.createdAt < :createdAt OR (favorites.createdAt = :createdAt AND dish.id < :dishId))',
          {
            createdAt: new Date(createdAt),
            dishId,
          },
        );
      } catch (error) {
        throw new HttpException('Invalid cursor format', 400);
      }
    }

    try {
      // Get results
      const favorites = await queryBuilder.getMany();

      // Determine if there's a next page
      const hasNextPage = favorites.length > limit;

      // If there's a next page, remove the last item
      if (hasNextPage) {
        favorites.pop();
      }

      // Get dishes
      const dishes = favorites.map((favorite) => favorite.dish);

      // Create cursor for next page
      let nextCursor = null;
      if (hasNextPage && favorites.length > 0) {
        const lastFavorite = favorites[favorites.length - 1];
        nextCursor = Buffer.from(
          `${lastFavorite.createdAt.toISOString()}_${lastFavorite.dish.id}`,
        ).toString('base64');
      }

      return { dishes, nextCursor };
    } catch (error) {
      console.error('Error getting favorite dishes:', error);

      // Alternative approach without using queryBuilder
      const favorites = await this.favoritesRepository.find({
        where: { user: { id: userId } },
        relations: ['dish'],
        order: { createdAt: 'DESC' },
      });

      // Filter dishes by search term
      const filteredFavorites = favorites.filter((favorite) => {
        const dish = favorite.dish;
        const title = dish.title.toLowerCase();
        const ingredients = dish.ingredients.toLowerCase();
        const term = searchTerm.toLowerCase();
        return title.includes(term) || ingredients.includes(term);
      });

      // Limit results count
      const limitedFavorites = filteredFavorites.slice(0, limit);
      const dishes = limitedFavorites.map((favorite) => favorite.dish);

      return { dishes, nextCursor: null };
    }
  }
}
