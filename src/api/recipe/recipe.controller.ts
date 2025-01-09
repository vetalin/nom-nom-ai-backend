import { Body, Controller, Post } from '@nestjs/common';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { RequestRecipeForDishDto } from './types/requestRecipeForDish.dto';
import { RecipeService } from './recipe.service';
import { RecipeEntity } from './recipe.entity';
import { ResponseRecipeForDishDto } from './types/responseRecipeForDish.dto';

@Controller('recipe')
export class RecipeController {
  constructor(private recipeService: RecipeService) {}

  @Post('get-recipe-for-dish')
  async getRecipeForDish(
    @Body(new ValidationPipe())
    requestRecipeForDishDto: RequestRecipeForDishDto,
  ) {
    const recipe = await this.recipeService.ensureRecipeForDish(
      requestRecipeForDishDto.dishId,
    );
    return this.convertRecipeEntityToDto(recipe);
  }

  private convertRecipeEntityToDto(
    recipe: RecipeEntity,
  ): ResponseRecipeForDishDto {
    const dto = new ResponseRecipeForDishDto();
    dto.id = recipe.id;
    dto.dishId = recipe.dish.id;
    dto.recipe = recipe.recipe;
    return dto;
  }
}
