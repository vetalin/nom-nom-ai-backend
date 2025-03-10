import {
  Controller,
  Get,
  UseGuards,
  Request,
  Query,
  Post,
  Body,
} from '@nestjs/common';
import { FavoritesService } from './favorites.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AllFavoritesResponseDto } from './types/AllFavoritesResponse.dto';
import { ResponseDishTalesDto } from '../dish/types/responseDishTales.dto';
import {
  FavoriteDishesRequestDto,
  FavoriteDishesResponseDto,
} from './dto/favorite-dishes-pagination.dto';
import { SearchFavoritesRequestDto } from './dto/search-favorites.dto';

@Controller('favorites')
@UseGuards(JwtAuthGuard)
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  async getAllFavorites(@Request() req): Promise<AllFavoritesResponseDto> {
    const userId = req.user.userId;
    const favoriteDishes = await this.favoritesService.getAllFavoriteDishes(
      userId,
    );
    const responseDto = new AllFavoritesResponseDto();
    responseDto.dishes = favoriteDishes.map((favoriteDish) => {
      return new ResponseDishTalesDto(
        favoriteDish.id,
        favoriteDish.title,
        favoriteDish.ingredients,
        favoriteDish.calories,
        favoriteDish.cookingTimeSeconds,
        favoriteDish.difficultyLevel,
        undefined,
        favoriteDish.imgUrl || null,
      );
    });
    return responseDto;
  }

  @Get('paginated')
  async getFavoriteDishes(
    @Query() query: FavoriteDishesRequestDto,
    @Request() req,
  ): Promise<FavoriteDishesResponseDto> {
    const { dishes, nextCursor } =
      await this.favoritesService.getFavoriteDishesWithPagination(
        req.user.userId,
        query.limit,
        query.cursor,
      );

    const responseDishes = dishes.map(
      (dish) =>
        new ResponseDishTalesDto(
          dish.id,
          dish.title,
          dish.ingredients,
          dish.calories,
          dish.cookingTimeSeconds,
          dish.difficultyLevel,
          undefined,
          dish.imgUrl || null,
        ),
    );

    return new FavoriteDishesResponseDto(responseDishes, nextCursor);
  }

  @Get('search')
  async searchFavoriteDishes(
    @Query() query: SearchFavoritesRequestDto,
    @Request() req,
  ): Promise<FavoriteDishesResponseDto> {
    const { dishes, nextCursor } =
      await this.favoritesService.searchFavoriteDishes(
        req.user.userId,
        query.searchTerm,
        query.limit,
        query.cursor,
      );

    const responseDishes = dishes.map(
      (dish) =>
        new ResponseDishTalesDto(
          dish.id,
          dish.title,
          dish.ingredients,
          dish.calories,
          dish.cookingTimeSeconds,
          dish.difficultyLevel,
          undefined,
          dish.imgUrl || null,
        ),
    );

    return new FavoriteDishesResponseDto(responseDishes, nextCursor);
  }
}
