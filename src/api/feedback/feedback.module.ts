import { Module } from '@nestjs/common';
import { TelegramService } from '../../services/telegram.service';
import { FeedbackController } from './feedback.controller';

@Module({
  providers: [TelegramService],
  controllers: [FeedbackController],
})
export class FeedbackModule {}
