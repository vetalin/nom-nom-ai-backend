import { Body, Controller, Post } from '@nestjs/common';
import { TelegramService } from '../../services/telegram.service';
import { returnResult } from '../../utils/returnResult';

@Controller('feedback')
export class FeedbackController {
  constructor(private readonly telegramService: TelegramService) {}

  @Post()
  async handleFeedback(@Body('message') message: string) {
    await this.telegramService.createMessage(message);
    return returnResult();
  }
}
