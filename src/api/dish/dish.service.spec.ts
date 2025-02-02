import { Test, TestingModule } from '@nestjs/testing';
import { DishService } from './dish.service';
import { ChatGptService } from '@services/chatgpt.service';
import { Repository } from 'typeorm';
import { DishEntity } from './dish.entity';
import { DishRepositoryProvider } from '@constants/repositoriesProviders';
import { lastValueFrom } from 'rxjs';
import { EventEmitter } from 'events';
import { tap } from 'rxjs/operators';
import { ChatCompletionStream } from 'openai/lib/ChatCompletionStream';
import { getQueueToken } from '@nestjs/bull';

jest.setTimeout(10000); // Увеличиваем таймаут для всех тестов

describe('DishService', () => {
  let service: DishService;
  let dishRepository: Repository<DishEntity>;
  let chatGptService: ChatGptService;

  // Создаем класс-мок для ChatCompletionStream
  class MockChatCompletionStream extends EventEmitter {
    currentChatCompletionSnapshot = '';

    constructor() {
      super();
    }

    async finalChatCompletion() {
      return {};
    }

    async *iterator() {
      yield {};
    }

    toReadableStream() {
      return null;
    }

    controller = null;
  }

  const mockDishes = [
    {
      id: '1',
      title: 'Борщ',
      ingredients: ['свекла', 'капуста', 'морковь'].join(', '),
      calories: 250,
      cookingTimeSeconds: 7200,
      difficultyLevel: 2,
      query: 'суп',
    },
    {
      id: '2',
      title: 'Щи',
      ingredients: ['капуста', 'морковь', 'картофель'].join(', '),
      calories: 200,
      cookingTimeSeconds: 5400,
      difficultyLevel: 1,
      query: 'суп',
    },
  ] as DishEntity[];

  const mockStreamResponse = {
    dishes: [
      {
        title: 'Том Ям',
        ingredients: ['креветки', 'кокосовое молоко', 'лемонграсс'].join(', '),
        calories: 300,
        cookingTimeSeconds: 3600,
        difficultyLevel: 3,
      },
      {
        title: 'Фо Бо',
        ingredients: ['говядина', 'рисовая лапша', 'базилик'].join(', '),
        calories: 400,
        cookingTimeSeconds: 4800,
        difficultyLevel: 2,
      },
    ],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DishService,
        {
          provide: DishRepositoryProvider,
          useValue: {
            findBy: jest.fn(),
            save: jest.fn(),
          },
        },
        {
          provide: ChatGptService,
          useValue: {
            setSystemPrompt: jest.fn(),
            createCompletionStructureStream: jest.fn().mockReturnValue({
              stream: new MockChatCompletionStream(),
              finalCompletion: async () => ({ dishes: [] }),
            }),
            promptMaxCount: jest
              .fn()
              .mockReturnValue('Предложи 4 варианта блюд.'),
            promptLanguage: jest
              .fn()
              .mockReturnValue('Используй русский язык.'),
          },
        },
        {
          provide: getQueueToken('dish-image-generation'),
          useValue: { add: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<DishService>(DishService);
    dishRepository = module.get<Repository<DishEntity>>(DishRepositoryProvider);
    chatGptService = module.get<ChatGptService>(ChatGptService);
  });

  describe('streamDishTales', () => {
    it('должен вернуть существующие блюда из БД, если они есть', async () => {
      const mockStream = new MockChatCompletionStream();
      jest.spyOn(dishRepository, 'findBy').mockResolvedValue(mockDishes);
      jest
        .spyOn(chatGptService, 'createCompletionStructureStream')
        .mockReturnValueOnce({
          stream: mockStream as unknown as ChatCompletionStream<unknown>,
          finalCompletion: async () => ({ dishes: [] }),
        });

      const stream = await service.streamDishTales('суп', false);
      const results: any[] = [];

      const streamPromise = lastValueFrom(
        stream.pipe(tap((data) => results.push(data))),
      );

      // Сразу завершаем стрим, так как все данные уже получены из БД
      process.nextTick(() => mockStream.emit('content.done'));

      await streamPromise;

      // 3 блюда: 2 из БД + 1 это done событие
      expect(results).toHaveLength(3);
      expect(results[0]).toEqual({
        index: 0,
        dish: mockDishes[0],
      });
      expect(results[1]).toEqual({
        index: 1,
        dish: mockDishes[1],
      });
      expect(dishRepository.findBy).toHaveBeenCalledWith({ query: 'суп' });
    }, 15000);

    it('должен запросить новые блюда из ChatGPT, если в БД ничего нет', async () => {
      const mockStream = new MockChatCompletionStream();
      jest.spyOn(dishRepository, 'findBy').mockResolvedValue([]);
      jest
        .spyOn(chatGptService, 'createCompletionStructureStream')
        .mockReturnValueOnce({
          stream: mockStream as unknown as ChatCompletionStream<unknown>,
          finalCompletion: async () => mockStreamResponse,
        });
      jest
        .spyOn(dishRepository, 'save')
        .mockImplementation(async (entity: DishEntity) => ({
          ...entity,
          id: Math.floor(Math.random() * 1000).toString(),
        }));

      const stream = await service.streamDishTales('азиатский суп', false);
      const results: any[] = [];

      const streamPromise = lastValueFrom(
        stream.pipe(tap((data) => results.push(data))),
      );

      process.nextTick(() => {
        // Эмулируем получение данных из стрима
        mockStream.emit('content.delta', {
          snapshot: '',
          parsed: {
            dishes: [mockStreamResponse.dishes[0]],
          },
        });

        mockStream.emit('content.delta', {
          snapshot: '',
          parsed: {
            dishes: mockStreamResponse.dishes,
          },
        });

        mockStream.emit('content.done');
      });

      await streamPromise;

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].dish.title).toBe('Том Ям');
      expect(chatGptService.createCompletionStructureStream).toHaveBeenCalled();
      expect(dishRepository.save).toHaveBeenCalled();
    }, 15000);
  });
});
