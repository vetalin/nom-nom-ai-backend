import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { ChatCompletion } from 'openai/src/resources/chat/completions';
import { OpenAiMessage } from '../common/openAi.type';

@Injectable()
export class ChatGptService {
  private openAi: OpenAI;
  private model = 'gpt-4o';
  private systemMessageCompletion?: OpenAiMessage;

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
    return 'Выводи результат в формате Markdown. Не пиши ```markdown';
  }

  async createCompletion(
    prompt: string,
    messages?: OpenAiMessage[],
  ): Promise<string> {
    const completionConfig = this.makeCompletionConfig(prompt, messages);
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

  private makeCompletionConfig(
    prompt: string,
    preBuildedMessages: OpenAiMessage[] = [],
  ) {
    const messages = [...preBuildedMessages];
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
