import { Injectable } from '@nestjs/common';
import { Telegraf } from 'telegraf';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TelegramService {
  bot: Telegraf = null;

  constructor(private configService: ConfigService) {
    this.bot = new Telegraf(this.configService.get('TELEGRAM_BOT_TOKEN'));
  }

  async createMessage(text: string, chatId?: string): Promise<void> {
    const feedbackChatId =
      chatId || this.configService.get('FEEDBACK_CHAT_ID') || '-1002184471615';
    await this.bot.telegram.sendMessage(feedbackChatId, text, {
      parse_mode: 'Markdown',
    });
  }
}
