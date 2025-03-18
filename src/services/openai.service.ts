import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import { ChatCompletion } from 'openai/src/resources/chat/completions';
import { OpenAiMessage } from '../common/openAi.type';
import { z } from 'zod';
import { ParsedChatCompletion } from 'openai/resources/beta/chat/completions';
import { ConfigService } from '@nestjs/config';
import {
  createOpenRouter,
  OpenRouterProvider,
} from '@openrouter/ai-sdk-provider';
import {
  generateObject,
  ObjectStreamPart,
  streamObject,
  DeepPartial,
  generateText,
} from 'ai';
import { filter, from, map, catchError } from 'rxjs';
import { EventEmitter } from 'events';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { dishesResponseSchema } from '@app/api/dish/types/dishCompletionResponse.type';
import { LoggerService } from './logger.service';

@Injectable()
export class OpenAiService {
  private openRouter: OpenRouterProvider;
  private openRouterModel;
  private openAi: OpenAI;
  private model = 'google/gemini-2.0-flash-001';
  private systemMessageCompletion?: OpenAiMessage;
  private logger: LoggerService;

  constructor(private configService: ConfigService, logger: LoggerService) {
    this.logger = logger;
    this.logger.addContext('OpenAiService');

    this.openRouter = createOpenRouter({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: this.configService.get('OPENROUTER_API_KEY'),
      headers: {
        'HTTP-Referer':
          this.configService.get('FRONTEND_URL') || 'https://nom-nom-ai.ru',
        'X-Title': 'NomNom AI',
      },
    });

    this.openRouterModel = this.openRouter.languageModel(this.model);

    this.openAi = new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: this.configService.get('OPENROUTER_API_KEY'),
      defaultHeaders: {
        'HTTP-Referer':
          this.configService.get('FRONTEND_URL') || 'https://nom-nom-ai.ru',
        'X-Title': 'NomNom AI',
      },
    });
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
      response_format: {
        type: 'json_object',
        schema: zodToJsonSchema(schema),
      },
    });
    const { object } = await generateObject({
      model: this.openRouterModel,
      schema: schema,
      schemaName: name,
      messages: completionConfig.messages,
      mode: 'json',
    });
    return object;
  }

  async createCompletion(
    prompt: string,
    messages?: OpenAiMessage[],
  ): Promise<string> {
    const completionConfig = this.makeCompletionConfig(prompt, messages);
    const { text } = await generateText({
      model: this.openRouterModel,
      messages: completionConfig.messages,
    });
    return text;
  }

  async createCompletionStructureStream<T>(
    prompt: string,
    schema: z.ZodType<T>,
    schemaName: string,
    messages?: OpenAiMessage[],
  ): Promise<{
    stream: EventEmitter;
    finalCompletion: () => Promise<T>;
  }> {
    try {
      const completionConfig = this.makeCompletionConfig(prompt, messages);

      const { object, fullStream } = streamObject<T>({
        model: this.openRouterModel,
        schema,
        schemaName,
        messages: completionConfig.messages,
        mode: 'json',
      });

      const stream = new EventEmitter();

      from(fullStream)
        .pipe(
          filter(
            (
              chunk,
            ): chunk is ObjectStreamPart<DeepPartial<T>> & {
              object: DeepPartial<T>;
            } =>
              'type' in chunk && chunk.type === 'object' && 'object' in chunk,
          ),
          map((chunk) => chunk.object),
          catchError((error) => {
            this.logger.error('Error while streaming:', error);
            stream.emit('refusal.done', error);
            throw error;
          }),
        )
        .subscribe((chunkObject) => {
          stream.emit('content.delta', { parsed: chunkObject });
        });
      return {
        stream,
        finalCompletion: () => object,
      };
    } catch (error) {
      console.error(error);
      throw error;
    }
  }

  async createCompletionStream(
    prompt: string,
    messages: OpenAiMessage[] = [],
    abortSignal?: AbortSignal,
  ) {
    const completionConfig = this.makeCompletionConfig(prompt, messages, {
      stream: true,
    });

    return this.openAi.chat.completions.create(completionConfig, {
      stream: true,
      signal: abortSignal,
    });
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
