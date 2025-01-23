import { Body, Controller, Post } from '@nestjs/common';
import { DishService } from './dish.service';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { RequestDishTalesDto } from './types/requestDishTales.dto';
import { ResponseDishTalesDto } from './types/responseDishTales.dto';

@Controller('dish')
export class DishController {
  constructor(private dishService: DishService) {}

  @Post('search-dish-tales')
  async getSearchDishTales(
    @Body(new ValidationPipe()) requestDishTalesDto: RequestDishTalesDto,
  ) {
    const dishTiles = await this.dishService.ensureDishTales(
      requestDishTalesDto.searchText,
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
