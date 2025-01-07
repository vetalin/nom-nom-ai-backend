import { Controller, Post } from '@nestjs/common';
import { DishService } from './dish.service';

@Controller('dish')
export class DishController {
  constructor(private dishService: DishService) {}

  @Post('search-dish-tales')
  async getSearchDishTales() {
    // const dishTiles = this.dishService.ensureDishTales();
    // return new ResponseDishTalesDto(dishTiles);
  }
}
