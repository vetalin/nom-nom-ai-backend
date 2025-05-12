import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Query,
  Sse,
  Get,
  Param,
  UseGuards,
  Request,
  Delete,
} from '@nestjs/common';
import { DishService } from './dish.service';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { RequestDishTalesDto } from './types/requestDishTales.dto';
import {
  ResponseDishTalesDto,
  ResponseSearchDishTalesDto,
} from './types/responseDishTales.dto';
import { MainSearchService } from '../mainSearch/mainSearch.service';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FavoritesService } from '../favorites/favorites.service';
import { LimitType } from '@app/services/fingerprint.service';
import { CheckFingerprintLimit } from '@app/decorators/check-fingerprint-limit.decorator';
import { FingerprintLimitGuard } from '@app/guards/fingerprint-limit.guard';
import { DishIdDto } from './types/dishId.dto';
import { FingerprintSource } from '@app/decorators/fingerprint-source.decorator';
import { User } from '@app/decorators';

@Controller('dish')
export class DishController {
  constructor(
    private dishService: DishService,
    private mainSearchService: MainSearchService,
    private favoritesService: FavoritesService,
  ) {}

  @Get('by-id/:id')
  async getDishById(@Param('id') id: string, @User() user) {
    const dish = await this.dishService.getDishById(id);

    // Check if user is authenticated
    let isFavorite = false;
    if (user) {
      isFavorite = await this.favoritesService.isFavoriteExists(user.id, id);
    }

    // Create DTO with information about whether the dish is in favorites
    return new ResponseDishTalesDto(
      dish.id,
      dish.title,
      dish.ingredients,
      dish.calories,
      dish.cookingTimeSeconds,
      dish.difficultyLevel,
      undefined,
      dish.imgUrl || null,
      undefined,
      isFavorite,
    );
  }

  @Get('all-ids')
  async getAllDishIds(): Promise<DishIdDto[]> {
    return await this.dishService.getAllDishIds();
  }

  @Post(':id/favorite')
  @UseGuards(JwtAuthGuard)
  async addToFavorites(@Param('id') id: string, @User() user) {
    console.log(user);
    await this.favoritesService.addFavorite(user.id, id);
    return { message: 'Dish added to favorites' };
  }

  @Delete(':id/favorite')
  @UseGuards(JwtAuthGuard)
  async removeFromFavorites(@Param('id') id: string, @User() user) {
    console.log(user);
    if (!user || !user.id) {
      throw new BadRequestException('User not found');
    }
    await this.favoritesService.removeFavorite(user.id, id);
    return { message: 'Dish removed from favorites' };
  }

  @UseGuards(FingerprintLimitGuard)
  @CheckFingerprintLimit(LimitType.DISH_SEARCH)
  @FingerprintSource('query')
  @Sse('stream-dish-tales')
  async streamDishTales(
    @Query() requestDishTalesDto: RequestDishTalesDto,
    @User() user,
  ): Promise<Observable<MessageEvent>> {
    const search = await this.mainSearchService.getSearchById(
      requestDishTalesDto.id,
    );

    if (!search.valid) {
      throw new BadRequestException(search.reason);
    }

    // Get userId from request if user is authenticated
    const userId = user?.id;

    // If user is authenticated, get their favorites list
    let favoriteIds: string[] = [];
    if (userId) {
      const favorites = await this.favoritesService.getFavoritesByUser(userId);
      favoriteIds = favorites.map((favorite) => favorite.dish.id);
    }

    const observableDishes = await this.dishService.streamDishTales(
      search,
      requestDishTalesDto.rewriteResults,
      requestDishTalesDto.cursor,
    );

    return observableDishes.pipe(
      map(({ index, dish, done, nextCursor }) => {
        if (done) {
          return {
            event: 'done',
            data: 'complete',
          } as unknown as MessageEvent;
        }

        // Check if dish is in favorites
        const isFavorite = favoriteIds.includes(dish.id);

        return {
          data: new ResponseDishTalesDto(
            dish.id,
            dish.title,
            dish.ingredients,
            dish.calories,
            dish.cookingTimeSeconds,
            dish.difficultyLevel,
            index,
            dish.imgUrl,
            nextCursor,
            isFavorite,
            dish.createdAt?.toISOString(),
          ),
        } as MessageEvent;
      }),
    );
  }

  @Post('search-dish-tales')
  async getSearchDishTales(
    @Body(new ValidationPipe()) requestDishTalesDto: RequestDishTalesDto,
    @User() user,
  ) {
    const search = await this.mainSearchService.getSearchById(
      requestDishTalesDto.id,
    );

    if (!search.valid) {
      throw new BadRequestException(search.reason);
    }

    const dishTiles = await this.dishService.ensureDishTales(
      search.text,
      requestDishTalesDto.rewriteResults,
      0,
      search,
    );

    // Get userId from request if user is authenticated
    const userId = user?.id;

    // If user is authenticated, get their favorites list
    let favoriteIds: string[] = [];
    if (userId) {
      const favorites = await this.favoritesService.getFavoritesByUser(userId);
      favoriteIds = favorites.map((favorite) => favorite.dish.id);
    }

    return new ResponseSearchDishTalesDto(
      dishTiles.map((dish) => {
        // Check if dish is in favorites
        const isFavorite = favoriteIds.includes(dish.id);

        return new ResponseDishTalesDto(
          dish.id,
          dish.title,
          dish.ingredients,
          dish.calories,
          dish.cookingTimeSeconds,
          dish.difficultyLevel,
          undefined,
          dish.imgUrl || null,
          undefined,
          isFavorite,
        );
      }),
      search.text,
    );
  }
}
