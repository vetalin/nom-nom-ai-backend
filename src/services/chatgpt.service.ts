import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { ChatCompletion } from 'openai/src/resources/chat/completions';
import { OpenAiMessage } from '../common/openAi.type';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';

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

  promptBoolean(): string {
    return 'Выводи результат в формате boolean. Ответ только true или false.';
  }

  async createCompletionStructure<T>(
    prompt: string,
    schema: z.ZodType<T>,
    messages?: OpenAiMessage[],
    name?: string,
  ): Promise<T> {
    const completionConfig = this.makeCompletionConfig(prompt, messages, {
      response_format: zodResponseFormat(schema, name),
    });
    const completion = await this.openAi.chat.completions.create(
      completionConfig,
    );
    const response = this.extractionCompletionResponse(completion);
    try {
      return JSON.parse(response) as T;
    } catch (error) {
      console.error('Error parsing JSON:', error);
      throw new Error('Failed to parse JSON response');
    }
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
    otherOptions = {},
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
      ...otherOptions,
    };
  }

  private extractionCompletionResponse(completion: ChatCompletion): string {
    return completion.choices[0].message.content;
  }
}
