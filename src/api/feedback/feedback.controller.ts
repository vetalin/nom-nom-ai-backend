import { Body, Controller, Post } from '@nestjs/common';
import { TelegramService } from '../../services/telegram.service';

@Controller('feedback')
export class FeedbackController {
  constructor(private readonly telegramService: TelegramService) {}

  @Post()
  async handleFeedback(@Body('message') message: string): Promise<void> {
    await this.telegramService.createMessage(message);
  }
}
