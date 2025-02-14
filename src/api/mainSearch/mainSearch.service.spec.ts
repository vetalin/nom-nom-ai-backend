import { Test, TestingModule } from '@nestjs/testing';
import { MainSearchService } from './mainSearch.service';
import { Repository } from 'typeorm';
import { Search } from './entities/search.entity';
import { SearchRepositoryProvider } from '@constants/repositoriesProviders';
import { BadRequestException } from '@nestjs/common';
import { mockSearchText } from './constants/search.mock';
import { transliterateText } from '@app/utils/transliterate';
import { filterString } from '@app/utils/stringFilter';
import { OpenAiService } from '@services/openai.service';

describe('MainSearchService', () => {
  let service: MainSearchService;
  let searchRepository: Repository<Search>;
  let openAiService: OpenAiService;

  const mockSearchRepository = {
    findOneBy: jest.fn(),
    save: jest.fn(),
  };

  const mockOpenAiService = {
    createCompletion: jest.fn(),
    promptBoolean: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MainSearchService,
        {
          provide: SearchRepositoryProvider,
          useValue: mockSearchRepository,
        },
        {
          provide: OpenAiService,
          useValue: mockOpenAiService,
        },
      ],
    }).compile();

    service = module.get<MainSearchService>(MainSearchService);
    searchRepository = module.get<Repository<Search>>(SearchRepositoryProvider);
    openAiService = module.get<OpenAiService>(OpenAiService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getSearchByUriText', () => {
    it('should return search if found', async () => {
      const mockSearch = new Search('test', 'test', true, 'dishes');
      mockSearchRepository.findOneBy.mockResolvedValue(mockSearch);

      const result = await service.getSearchByUriText('test');

      expect(result).toEqual(mockSearch);
      expect(mockSearchRepository.findOneBy).toHaveBeenCalledWith({
        uriText: 'test',
      });
    });

    it('should throw BadRequestException if search not found', async () => {
      mockSearchRepository.findOneBy.mockResolvedValue(null);

      await expect(service.getSearchByUriText('test')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('correctly transliterates text', async () => {
      mockSearchRepository.findOneBy.mockResolvedValue(null);
      mockOpenAiService.createCompletion.mockResolvedValue('true');

      const { uriText } = await service.mainSearch(mockSearchText);
      expect(uriText).toEqual(encodeURIComponent(filterString(mockSearchText)));
    });
  });

  describe('mainSearch', () => {
    it('should return existing search if found', async () => {
      const mockSearch = new Search('test', 'test', true, 'dishes');
      mockSearchRepository.findOneBy.mockResolvedValue(mockSearch);

      const result = await service.mainSearch('test');

      expect(result).toEqual({
        result: true,
        uriText: 'test',
      });
      expect(mockSearchRepository.findOneBy).toHaveBeenCalledWith({
        text: 'test',
      });
      expect(openAiService.createCompletion).not.toHaveBeenCalled();
    });

    it('should create new valid search if not found', async () => {
      mockSearchRepository.findOneBy.mockResolvedValue(null);
      mockOpenAiService.createCompletion.mockResolvedValue('true');

      const result = await service.mainSearch('test');

      expect(result).toEqual({
        result: true,
        view: 'dishes',
        uriText: 'test',
      });
      expect(mockSearchRepository.save).toHaveBeenCalled();
    });

    it('should create new invalid search if validation fails', async () => {
      mockSearchRepository.findOneBy.mockResolvedValue(null);
      mockOpenAiService.createCompletion.mockResolvedValue('false');

      const result = await service.mainSearch('invalid query');

      expect(result.result).toBe(false);
      expect(result.reason).toBeDefined();
      expect(mockSearchRepository.save).toHaveBeenCalled();
    });
  });
});
