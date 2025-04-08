import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RecipeChatService } from './recipe-chat.service';
import { ResponseChatMessagesDto } from './types/responseChatMessages.dto';
import { User } from '@app/decorators/user/user.decorator';

@Controller('recipe-chat')
@UseGuards(JwtAuthGuard)
export class RecipeChatController {
  constructor(private recipeChatService: RecipeChatService) {}

  @Get()
  async getChat(
    @Request() req,
    @Query('recipe_id') recipeId: string,
    @User('id') userId,
  ): Promise<ResponseChatMessagesDto> {
    const chat = await this.recipeChatService.getChatByUserAndRecipe(
      userId,
      recipeId,
    );
    return { messages: chat.messages };
  }
}
