import { Test, TestingModule } from '@nestjs/testing';
import { ChatGptService } from './chatgpt.service';
import OpenAI from 'openai';
import { z } from 'zod';

jest.mock('openai');

describe('ChatGptService', () => {
  let service: ChatGptService;
  let mockOpenAI: jest.Mocked<OpenAI>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ChatGptService],
    }).compile();

    service = module.get<ChatGptService>(ChatGptService);
    mockOpenAI = new OpenAI({ apiKey: 'test' }) as jest.Mocked<OpenAI>;
    (service as any).openAi = mockOpenAI;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('prompt formatting', () => {
    it('should format CSV prompt correctly', () => {
      expect(service.promptCsv()).toBe('Выводи результат в формате CSV.');
      expect(service.promptCsv('example')).toBe(
        'Выводи результат в формате CSV. Пример: example',
      );
    });

    it('should format language prompt correctly', () => {
      expect(service.promptLanguage('русский')).toBe(
        'Выводи результат на языке русский',
      );
    });

    it('should format max count prompt correctly', () => {
      expect(service.promptMaxCount(5)).toBe(
        'Максимальное количество ответов: 5',
      );
    });

    it('should format columns prompt correctly', () => {
      expect(service.promptColumns('col1', 'col2')).toBe(
        'Выводи результат в формате CSV. Колонки: col1, col2',
      );
    });

    it('should format markdown prompt correctly', () => {
      expect(service.promptMarkdown()).toBe(
        'Выводи результат в формате Markdown. Не пиши ```markdown',
      );
    });

    it('should format boolean prompt correctly', () => {
      expect(service.promptBoolean()).toBe(
        'Выводи результат в формате boolean. Ответ только true или false.',
      );
    });
  });

  describe('createCompletionStructure', () => {
    it('should create structured completion successfully', async () => {
      const mockSchema = z.object({
        test: z.string(),
      });

      const mockResponse = {
        choices: [
          {
            message: {
              parsed: { test: 'value' },
            },
          },
        ],
      };

      mockOpenAI.beta = {
        chat: {
          completions: {
            parse: jest.fn().mockResolvedValue(mockResponse),
          } as any,
        },
      } as any;

      const result = await service.createCompletionStructure(
        'test prompt',
        mockSchema,
        'test',
      );

      expect(result).toEqual({ test: 'value' });
    });
  });

  describe('createCompletion', () => {
    it('should create simple completion successfully', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'test response',
            },
          },
        ],
      };

      mockOpenAI.chat = {
        completions: {
          create: jest.fn().mockResolvedValue(mockResponse),
        },
      } as any;

      const result = await service.createCompletion('test prompt');

      expect(result).toBe('test response');
    });
  });

  describe('createCompletionStructureStream', () => {
    it('should handle streaming responses correctly', async () => {
      const mockSchema = z.object({
        test: z.string(),
      });

      const mockStream = {
        [Symbol.asyncIterator]: async function* () {
          yield {
            choices: [
              {
                delta: {
                  content: '{"test": "val',
                },
              },
            ],
          };
          yield {
            choices: [
              {
                delta: {
                  content: 'ue"}',
                },
              },
            ],
          };
        },
      };

      mockOpenAI.beta = {
        chat: {
          completions: {
            stream: jest.fn().mockResolvedValue(mockStream),
          },
        },
      } as any;

      const results = [];
      for await (const result of service.createCompletionStructureStream(
        'test prompt',
        mockSchema,
        'test',
      )) {
        results.push(result);
      }

      expect(results).toEqual([{ test: 'value' }]);
    });
  });
});
