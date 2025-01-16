import {
  Body,
  Controller,
  Post,
  Put,
  UseGuards,
  Request,
  Delete,
} from '@nestjs/common';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { RequestRecipeForDishDto } from './types/requestRecipeForDish.dto';
import { RecipeService } from './recipe.service';
import { RecipeEntity } from './recipe.entity';
import { ResponseRecipeForDishDto } from './types/responseRecipeForDish.dto';
import { RequestChatResponseDto } from './types/requestChatResponse.dto';
import { ResponseChatMessageDto } from './types/responseChatMessage.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AddToFavoritesRequestDto } from './types/addToFavoritesRequest.dto';
import { FavoritesService } from '../favorites/favorites.service';

@Controller('recipe')
export class RecipeController {
  constructor(
    private recipeService: RecipeService,
    private favoritesService: FavoritesService,
  ) {}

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

  @UseGuards(JwtAuthGuard)
  @Put('add-to-favorites')
  async addToFavorites(
    @Request() req,
    @Body(new ValidationPipe()) { recipeId }: AddToFavoritesRequestDto,
  ) {
    return this.favoritesService.addFavorite(req.user.userId, recipeId);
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

  @UseGuards(JwtAuthGuard)
  @Delete('remove-from-favorites')
  async removeFromFavorites(
    @Request() req,
    @Body(new ValidationPipe()) { recipeId }: AddToFavoritesRequestDto,
  ) {
    return this.favoritesService.removeFavorite(req.user.userId, recipeId);
  }
}
