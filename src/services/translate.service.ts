import { Injectable } from '@nestjs/common';
import { ChatGptService } from './chatgpt.service';

@Injectable()
export class TranslateService {
  constructor(private readonly chatGptService: ChatGptService) {
    this.chatGptService.setSystemPrompt(
      'You are a translator. You translate russian text to english.',
    );
  }

  async translate(text: string): Promise<string> {
    return this.chatGptService.createCompletion(text);
  }
}
