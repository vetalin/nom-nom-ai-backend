import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { DishService } from './dish.service';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { RequestDishTalesDto } from './types/requestDishTales.dto';
import {
  ResponseDishTalesDto,
  ResponseSearchDishTalesDto,
} from './types/responseDishTales.dto';
import { MainSearchService } from '../mainSearch/mainSearch.service';

@Controller('dish')
export class DishController {
  constructor(
    private dishService: DishService,
    private mainSearchService: MainSearchService,
  ) {}

  @Post('search-dish-tales')
  async getSearchDishTales(
    @Body(new ValidationPipe()) requestDishTalesDto: RequestDishTalesDto,
  ) {
    const search = await this.mainSearchService.getSearchByLatinText(
      requestDishTalesDto.latinText,
    );

    if (!search.valid) {
      throw new BadRequestException(search.reason);
    }

    const dishTiles = await this.dishService.ensureDishTales(
      search.text,
      requestDishTalesDto.rewriteResults,
      requestDishTalesDto.offset,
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
