import {
  Body,
  Controller,
  Post,
  Put,
  UseGuards,
  Request,
  Delete,
  Sse,
  Param,
  Get,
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
import { AuthService } from '../auth/auth.service';
import { returnResult } from '../../utils/returnResult';
import { Observable } from 'rxjs';
import { MessageEvent } from '@nestjs/common';
import { LimitType } from '@app/services/fingerprint.service';
import { FingerprintLimitGuard } from '@app/guards/fingerprint-limit.guard';
import { CheckFingerprintLimit } from '@app/decorators/check-fingerprint-limit.decorator';
import { FingerprintSource } from '@app/decorators/fingerprint-source.decorator';

@Controller('recipe')
export class RecipeController {
  constructor(
    private recipeService: RecipeService,
    private favoritesService: FavoritesService,
    private authService: AuthService,
  ) {}

  @Post('get-recipe-for-dish')
  async getRecipeForDish(
    @Request() request,
    @Body(new ValidationPipe())
    requestRecipeForDishDto: RequestRecipeForDishDto,
  ) {
    const recipe = await this.recipeService.ensureRecipeForDish(
      requestRecipeForDishDto.dishId,
    );
    const recipeResponse = this.convertRecipeEntityToDto(
      recipe,
      requestRecipeForDishDto.dishId,
    );

    const userId = await this.authService.getUserIdFromHeader(
      request.rawHeaders,
    );
    if (!userId) {
      return recipeResponse;
    }

    recipeResponse.isFavorite = await this.favoritesService.isFavoriteExists(
      userId,
      recipe.id,
    );
    return recipeResponse;
  }

  @UseGuards(FingerprintLimitGuard)
  @CheckFingerprintLimit(LimitType.RECIPE_CHAT)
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

  @UseGuards(FingerprintLimitGuard)
  @CheckFingerprintLimit(LimitType.RECIPE_CHAT)
  @FingerprintSource('query')
  @Sse('stream-chat-message')
  async streamChatMessage(
    @Request() request,
    @Body(new ValidationPipe()) requestChatResponseDto: RequestChatResponseDto,
  ): Promise<Observable<MessageEvent>> {
    const userId = await this.authService.getUserIdFromHeader(
      request.rawHeaders,
    );
    return this.recipeService.streamChatMessage(requestChatResponseDto, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Put('add-to-favorites')
  async addToFavorites(
    @Request() req,
    @Body(new ValidationPipe()) { recipeId }: AddToFavoritesRequestDto,
  ) {
    await this.favoritesService.addFavorite(req.user.userId, recipeId);
    return returnResult();
  }

  @UseGuards(JwtAuthGuard)
  @Delete('remove-from-favorites')
  async removeFromFavorites(
    @Request() req,
    @Body(new ValidationPipe()) { recipeId }: AddToFavoritesRequestDto,
  ) {
    await this.favoritesService.removeFavorite(req.user.userId, recipeId);
    return returnResult();
  }

  @UseGuards(FingerprintLimitGuard)
  @CheckFingerprintLimit(LimitType.RECIPE_GENERATION)
  @FingerprintSource('query')
  @Sse('stream-recipe/:dishId')
  async streamRecipeForDish(
    @Param('dishId') dishId: string,
  ): Promise<Observable<MessageEvent>> {
    return this.recipeService.streamRecipeForDish(dishId);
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
