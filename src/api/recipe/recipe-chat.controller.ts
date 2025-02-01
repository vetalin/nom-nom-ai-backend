import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { ClerkAuthGuard } from '../../guards/clerk-auth.guard';
import { RecipeChatService } from './recipe-chat.service';
import { ResponseChatMessagesDto } from './types/responseChatMessages.dto';

@Controller('recipe-chat')
@UseGuards(ClerkAuthGuard)
export class RecipeChatController {
  constructor(private recipeChatService: RecipeChatService) {}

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
