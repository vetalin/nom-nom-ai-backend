import { Injectable } from '@nestjs/common';
import { OpenAiService } from './openai.service';

@Injectable()
export class TranslateService {
  constructor(private readonly openAiService: OpenAiService) {
    this.openAiService.setSystemPrompt(
      'You are a translator. You translate russian text to english.',
    );
  }

  async translate(text: string): Promise<string> {
    return this.openAiService.createCompletion(text);
  }
}
