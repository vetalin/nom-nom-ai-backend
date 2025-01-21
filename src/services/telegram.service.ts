import { Injectable } from '@nestjs/common';
import { Telegraf } from 'telegraf';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TelegramService {
  bot: Telegraf = null;

  constructor(private configService: ConfigService) {
    this.bot = new Telegraf(this.configService.get('TELEGRAM_BOT_TOKEN'));
  }

  async createMessage(text: string): Promise<void> {
    const feedbackChatId = this.configService.get('FEEDBACK_CHAT_ID');
    await this.bot.telegram.sendMessage(feedbackChatId, text, {
      parse_mode: 'Markdown',
    });
  }
}
