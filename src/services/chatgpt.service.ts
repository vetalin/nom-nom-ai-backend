import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { ChatCompletion } from 'openai/src/resources/chat/completions';

@Injectable()
export class ChatGptService {
  private openAi: OpenAI;
  private model = 'gpt-4o';

  constructor() {
    this.openAi = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }

  promptCsv(example?: string): string {
    return `Выводи результат в формате CSV.${
      example ? ` Пример: ${example}` : ''
    }`;
  }

  promptColumns(...columns: string[]): string {
    return `Выводи результат в формате CSV. Колонки: ${columns.join(', ')}`;
  }

  async createCompletion(prompt: string): Promise<string> {
    const completionConfig = this.makeCompletionConfig(prompt);
    const completion = await this.openAi.chat.completions.create(
      completionConfig,
    );
    return this.extractionCompletionResponse(completion);
  }

  private makeCompletionConfig(prompt: string) {
    return {
      model: this.model,
      messages: [
        {
          role: 'system' as const,
          content: prompt,
        },
      ],
    };
  }

  private extractionCompletionResponse(completion: ChatCompletion): string {
    return completion.choices[0].message.content;
  }
}
