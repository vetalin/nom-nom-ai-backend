import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { FavoritesService } from './favorites.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AllFavoritesResponseDto } from './types/AllFavoritesResponse.dto';
import { ResponseDishTalesDto } from '../dish/types/responseDishTales.dto';

@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @UseGuards(JwtAuthGuard)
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
      );
    });
    return responseDto;
  }
}
