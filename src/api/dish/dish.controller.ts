import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Query,
  Sse,
  Get,
  Param,
  ParseIntPipe,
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
import { Observable, from } from 'rxjs';
import { map } from 'rxjs/operators';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FavoritesService } from '../favorites/favorites.service';
import { log } from 'console';
import { LimitType } from '@app/services/fingerprint.service';
import { CheckFingerprintLimit } from '@app/decorators/check-fingerprint-limit.decorator';
import { FingerprintLimitGuard } from '@app/guards/fingerprint-limit.guard';
import { DishIdDto } from './types/dishId.dto';
import { FingerprintSource } from '@app/decorators/fingerprint-source.decorator';

@Controller('dish')
export class DishController {
  constructor(
    private dishService: DishService,
    private mainSearchService: MainSearchService,
    private favoritesService: FavoritesService,
  ) {}

  @Get('by-id/:id')
  async getDishById(@Param('id') id: string) {
    return await this.dishService.getDishById(id);
  }

  @Get('all-ids')
  async getAllDishIds(): Promise<DishIdDto[]> {
    return await this.dishService.getAllDishIds();
  }

  @Post(':id/favorite')
  @UseGuards(JwtAuthGuard)
  async addToFavorites(@Param('id') id: string, @Request() req) {
    console.log(req.user);
    await this.favoritesService.addFavorite(req.user.userId, id);
    return { message: 'Блюдо успешно добавлено в избранное' };
  }

  @Delete(':id/favorite')
  @UseGuards(JwtAuthGuard)
  async removeFromFavorites(@Param('id') id: string, @Request() req) {
    await this.favoritesService.removeFavorite(req.user.userId, id);
    return { message: 'Блюдо успешно удалено из избранного' };
  }

  @UseGuards(FingerprintLimitGuard)
  @CheckFingerprintLimit(LimitType.DISH_SEARCH)
  @FingerprintSource('query')
  @Sse('stream-dish-tales')
  async streamDishTales(
    @Query() requestDishTalesDto: RequestDishTalesDto,
  ): Promise<Observable<MessageEvent>> {
    const search = await this.mainSearchService.getSearchByUriText(
      encodeURIComponent(requestDishTalesDto.uriText),
    );

    if (!search.valid) {
      throw new BadRequestException(search.reason);
    }

    const observableDishes = await this.dishService.streamDishTales(
      requestDishTalesDto.rewriteResults,
      search,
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
          ),
        } as MessageEvent;
      }),
    );
  }

  @Post('search-dish-tales')
  async getSearchDishTales(
    @Body(new ValidationPipe()) requestDishTalesDto: RequestDishTalesDto,
  ) {
    const search = await this.mainSearchService.getSearchByUriText(
      requestDishTalesDto.uriText,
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

    return new ResponseSearchDishTalesDto(
      dishTiles.map(
        (dish) =>
          new ResponseDishTalesDto(
            dish.id,
            dish.title,
            dish.ingredients,
            dish.calories,
            dish.cookingTimeSeconds,
            dish.difficultyLevel,
          ),
      ),
      search.text,
    );
  }
}
