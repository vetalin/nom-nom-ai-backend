import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { ChatCompletion } from 'openai/src/resources/chat/completions';
import { OpenAiMessage } from '../common/openAi.type';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';
import { ParsedChatCompletion } from 'openai/resources/beta/chat/completions';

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

  promptLanguage(language: string): string {
    return `Выводи результат на языке ${language}`;
  }

  promptMaxCount(count: number): string {
    return `Максимальное количество ответов: ${count}`;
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
    name: string,
    messages?: OpenAiMessage[],
  ): Promise<T> {
    const completionConfig = this.makeCompletionConfig(prompt, messages, {
      response_format: zodResponseFormat(schema, name),
    });
    const completion = await this.openAi.beta.chat.completions.parse(
      completionConfig,
    );
    return this.extractionStructuredCompletionResponse<T>(completion);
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

  async *createCompletionStructureStream<T>(
    prompt: string,
    schema: z.ZodType<T>,
    name: string,
    messages?: OpenAiMessage[],
  ): AsyncGenerator<T> {
    const completionConfig = this.makeCompletionConfig(prompt, messages, {
      response_format: zodResponseFormat(schema, name),
      stream: true,
    });

    const stream = await this.openAi.beta.chat.completions.stream(
      completionConfig,
    );

    let buffer = '';
    for await (const chunk of stream) {
      const completion = chunk.choices[0]?.delta?.content;
      if (completion) {
        buffer += completion;
        try {
          const parsed = JSON.parse(buffer);
          const validated = schema.parse(parsed);
          buffer = ''; // Очищаем буфер после успешного парсинга
          yield validated;
        } catch (e) {
          // Продолжаем накапливать буфер, пока не получим валидный JSON
          continue;
        }
      }
    }

    // Проверяем, остались ли данные в буфере
    if (buffer.trim()) {
      try {
        const parsed = JSON.parse(buffer);
        const validated = schema.parse(parsed);
        yield validated;
      } catch (e) {
        console.error('Failed to parse remaining buffer:', buffer);
      }
    }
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

  private extractionStructuredCompletionResponse<T>(
    completion: ParsedChatCompletion<T>,
  ): T {
    const message = completion.choices[0].message;
    if (message.parsed) {
      return message.parsed;
    }
  }
}
