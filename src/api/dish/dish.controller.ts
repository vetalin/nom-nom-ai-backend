import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { DishService } from './dish.service';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { RequestDishTalesDto } from './types/requestDishTales.dto';
import { ResponseDishTalesDto } from './types/responseDishTales.dto';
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

    return dishTiles.map(
      (dishTile) =>
        new ResponseDishTalesDto(
          dishTile.id,
          dishTile.title,
          dishTile.ingredients,
        ),
    );
  }
}
