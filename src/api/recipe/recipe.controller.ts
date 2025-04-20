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
  Query,
} from '@nestjs/common';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { RequestRecipeForDishDto } from './types/requestRecipeForDish.dto';
import { RecipeService } from './recipe.service';
import { RecipeEntity } from './recipe.entity';
import { ResponseRecipeForDishDto } from './types/responseRecipeForDish.dto';
import { RequestChatResponseDto } from './types/requestChatResponse.dto';
import { ResponseChatMessageDto } from './types/responseChatMessage.dto';
import { AuthService } from '../auth/auth.service';
import { Observable } from 'rxjs';
import { MessageEvent } from '@nestjs/common';
import { LimitType } from '@app/services/fingerprint.service';
import { FingerprintLimitGuard } from '@app/guards/fingerprint-limit.guard';
import { CheckFingerprintLimit } from '@app/decorators/check-fingerprint-limit.decorator';
import { FingerprintSource } from '@app/decorators/fingerprint-source.decorator';
import { User } from '@app/decorators/user';

@Controller('recipe')
export class RecipeController {
  constructor(
    private recipeService: RecipeService,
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

    return recipeResponse;
  }

  @UseGuards(FingerprintLimitGuard)
  @CheckFingerprintLimit(LimitType.RECIPE_CHAT)
  @Post('send-chat-message')
  async sendChatMessage(
    @User('id') userId: string,
    @Body(new ValidationPipe()) requestChatResponseDto: RequestChatResponseDto,
  ) {
    const responseChatMessageDto = new ResponseChatMessageDto();
    responseChatMessageDto.content = await this.recipeService.sendChatMessage(
      requestChatResponseDto,
      userId,
    );
    responseChatMessageDto.role = 'assistant';
    return responseChatMessageDto;
  }

  @UseGuards(FingerprintLimitGuard)
  @CheckFingerprintLimit(LimitType.RECIPE_CHAT)
  @FingerprintSource('query')
  @Sse('stream-chat-message')
  async streamChatMessage(
    @Request() request,
    @Query('recipeId') recipeId: string,
    @Query('message') message: string,
    @Query('messages') messages?: string,
  ): Promise<Observable<MessageEvent>> {
    const requestChatResponseDto: RequestChatResponseDto = {
      recipeId,
      message,
      messages: messages ? JSON.parse(messages) : undefined,
    };

    const userId = await this.authService.getUserIdFromHeader(
      request.rawHeaders,
      request.query,
    );
    return this.recipeService.streamChatMessage(requestChatResponseDto, userId);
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
