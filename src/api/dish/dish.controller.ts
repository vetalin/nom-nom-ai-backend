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

@Controller('dish')
export class DishController {
  constructor(
    private dishService: DishService,
    private mainSearchService: MainSearchService,
  ) {}

  @Get('by-id/:id')
  async getDishById(@Param('id') id: string) {
    return await this.dishService.getDishById(id);
  }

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
      search.text,
      requestDishTalesDto.rewriteResults,
    );

    return observableDishes.pipe(
      map(({ index, dish, done }) => {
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
