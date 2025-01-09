import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { ChatCompletion } from 'openai/src/resources/chat/completions';

@Injectable()
export class ChatGptService {
  private openAi: OpenAI;
  private model = 'gpt-4o';
  private systemMessageCompletion?: { role: string; content: string };

  constructor() {
    this.openAi = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }

  setSystemPrompt(systemPrompt: string) {
    this.systemMessageCompletion = this.setSystemMessage(systemPrompt);
  }

  promptCsv(example?: string): string {
    return `Выводи результат в формате CSV.${
      example ? ` Пример: ${example}` : ''
    }`;
  }

  promptColumns(...columns: string[]): string {
    return `Выводи результат в формате CSV. Колонки: ${columns.join(', ')}`;
  }

  promptMarkdown(): string {
    return 'Выводи результат в формате Markdown';
  }

  async createCompletion(prompt: string): Promise<string> {
    const completionConfig = this.makeCompletionConfig(prompt);
    const completion = await this.openAi.chat.completions.create(
      completionConfig,
    );
    return this.extractionCompletionResponse(completion);
  }

  private setSystemMessage(systemPrompt: string) {
    return {
      role: 'system' as const,
      content: systemPrompt,
    };
  }

  private makeCompletionConfig(prompt: string) {
    const messages = [];
    if (this.systemMessageCompletion) {
      messages.push(this.systemMessageCompletion);
    }

    messages.push({
      role: 'user' as const,
      content: prompt,
    });

    return {
      model: this.model,
      messages,
    };
  }

  private extractionCompletionResponse(completion: ChatCompletion): string {
    return completion.choices[0].message.content;
  }
}
