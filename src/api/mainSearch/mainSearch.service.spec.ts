import { Test, TestingModule } from '@nestjs/testing';
import { MainSearchService } from './mainSearch.service';
import { ChatGptService } from '../../services/chatgpt.service';
import { Repository } from 'typeorm';
import { Search } from './entities/search.entity';
import { SearchRepositoryProvider } from '../../constants/repositoriesProviders';
import { BadRequestException } from '@nestjs/common';

describe('MainSearchService', () => {
  let service: MainSearchService;
  let chatGptService: ChatGptService;
  let searchRepository: Repository<Search>;

  const mockChatGptService = {
    createCompletion: jest.fn(),
    promptBoolean: jest.fn(),
  };

  const mockSearchRepository = {
    findOne: jest.fn(),
    save: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MainSearchService,
        {
          provide: ChatGptService,
          useValue: mockChatGptService,
        },
        {
          provide: SearchRepositoryProvider,
          useValue: mockSearchRepository,
        },
      ],
    }).compile();

    service = module.get<MainSearchService>(MainSearchService);
    chatGptService = module.get<ChatGptService>(ChatGptService);
    searchRepository = module.get<Repository<Search>>(SearchRepositoryProvider);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getSearchByLatinText', () => {
    it('should return search if found', async () => {
      const mockSearch = new Search('test', 'test', true, 'dishes');
      mockSearchRepository.findOne.mockResolvedValue(mockSearch);

      const result = await service.getSearchByLatinText('test');

      expect(result).toEqual(mockSearch);
      expect(mockSearchRepository.findOne).toHaveBeenCalledWith({
        where: { latinText: 'test' },
      });
    });

    it('should throw BadRequestException if search not found', async () => {
      mockSearchRepository.findOne.mockResolvedValue(null);

      await expect(service.getSearchByLatinText('test')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('mainSearch', () => {
    it('should return existing search if found', async () => {
      const mockSearch = new Search('test', 'test', true, 'dishes');
      mockSearchRepository.findOne.mockResolvedValue(mockSearch);

      const result = await service.mainSearch('test');

      expect(result).toEqual({
        result: true,
        latinText: 'test',
      });
      expect(mockSearchRepository.findOne).toHaveBeenCalledWith({
        where: { text: 'test' },
      });
      expect(chatGptService.createCompletion).not.toHaveBeenCalled();
    });

    it('should create new valid search if not found', async () => {
      mockSearchRepository.findOne.mockResolvedValue(null);
      mockChatGptService.createCompletion.mockResolvedValue('true');

      const result = await service.mainSearch('test');

      expect(result).toEqual({
        result: true,
        view: 'dishes',
        latinText: 'test',
      });
      expect(mockSearchRepository.save).toHaveBeenCalled();
    });

    it('should create new invalid search if validation fails', async () => {
      mockSearchRepository.findOne.mockResolvedValue(null);
      mockChatGptService.createCompletion.mockResolvedValue('false');

      const result = await service.mainSearch('invalid query');

      expect(result.result).toBe(false);
      expect(result.reason).toBeDefined();
      expect(mockSearchRepository.save).toHaveBeenCalled();
    });
  });
});
