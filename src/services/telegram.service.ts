import { Injectable } from '@nestjs/common';
import { Telegraf } from 'telegraf';

const FEEDBACK_BOT_API = '6617466500:AAH_12ZPU9D3yXgvpXUlgRZp0xSyzF-4KEA';
const FEEDBACK_CHAT_ID = '-1001725414987';
const GENERATION_CHAT_ID = '-1002403887756';

@Injectable()
export class TelegramService {
  bot: Telegraf = null;

  constructor() {
    this.bot = new Telegraf(FEEDBACK_BOT_API);
  }

  async createMessage(text: string): Promise<void> {
    await this.bot.telegram.sendMessage(FEEDBACK_CHAT_ID, text, {
      parse_mode: 'Markdown',
    });
  }

  async createGenerationMessage(text: string): Promise<void> {
    await this.bot.telegram.sendMessage(GENERATION_CHAT_ID, text, {
      parse_mode: 'Markdown',
    });
  }
}
