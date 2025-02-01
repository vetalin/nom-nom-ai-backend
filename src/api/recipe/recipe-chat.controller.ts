import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RecipeChatService } from './recipe-chat.service';
import { ResponseChatMessagesDto } from './types/responseChatMessages.dto';

@Controller('recipe-chat')
export class RecipeChatController {
  constructor(private recipeChatService: RecipeChatService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getChat(
    @Request() req,
    @Query('recipeId') recipeId: string,
  ): Promise<ResponseChatMessagesDto> {
    const userId = req.user.userId;
    const chat = await this.recipeChatService.getChatByUserAndRecipe(
      userId,
      recipeId,
    );
    return { messages: chat.messages };
  }
}
