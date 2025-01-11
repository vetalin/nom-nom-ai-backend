import { Body, Controller, Post } from '@nestjs/common';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { RequestRecipeForDishDto } from './types/requestRecipeForDish.dto';
import { RecipeService } from './recipe.service';
import { RecipeEntity } from './recipe.entity';
import { ResponseRecipeForDishDto } from './types/responseRecipeForDish.dto';
import { RequestChatResponseDto } from './types/requestChatResponse.dto';
import { ResponseChatMessageDto } from './types/responseChatMessage.dto';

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
    return this.convertRecipeEntityToDto(
      recipe,
      requestRecipeForDishDto.dishId,
    );
  }

  @Post('send-chat-message')
  async sendChatMessage(
    @Body(new ValidationPipe()) requestChatResponseDto: RequestChatResponseDto,
  ) {
    const responseChatMessageDto = new ResponseChatMessageDto();
    responseChatMessageDto.content = await this.recipeService.sendChatMessage(
      requestChatResponseDto,
    );
    return responseChatMessageDto;
  }

  private convertRecipeEntityToDto(
    recipe: RecipeEntity,
    dishId: string,
  ): ResponseRecipeForDishDto {
    const dto = new ResponseRecipeForDishDto();
    dto.id = recipe.id;
    dto.dishId = dishId;
    dto.recipe = recipe.recipe;
    return dto;
  }
}
