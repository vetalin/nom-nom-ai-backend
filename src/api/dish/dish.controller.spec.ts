import { Test, TestingModule } from '@nestjs/testing';
import { DishController } from './dish.controller';
import { DishService } from './dish.service';
import { MainSearchService } from '../mainSearch/mainSearch.service';
import { BadRequestException } from '@nestjs/common';
import { RequestDishTalesDto } from './types/requestDishTales.dto';
import { DishEntity } from './dish.entity';
import { firstValueFrom } from 'rxjs';

export const createMockDishEntity = (
  id: string,
  title: string,
  ingredients: string,
) => {
  const dishEntity = new DishEntity();
  dishEntity.id = id;
  dishEntity.title = title;
  dishEntity.ingredients = ingredients;
  return dishEntity;
};

describe('DishController', () => {
  let controller: DishController;
  let dishService: DishService;
  let mainSearchService: MainSearchService;

  const mockDishService = {
    streamDishTales: jest.fn(),
    ensureDishTales: jest.fn(),
  };

  const mockMainSearchService = {
    getSearchByLatinText: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DishController],
      providers: [
        {
          provide: DishService,
          useValue: mockDishService,
        },
        {
          provide: MainSearchService,
          useValue: mockMainSearchService,
        },
      ],
    }).compile();

    controller = module.get<DishController>(DishController);
    dishService = module.get<DishService>(DishService);
    mainSearchService = module.get<MainSearchService>(MainSearchService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('streamDishTales', () => {
    const mockRequest: RequestDishTalesDto = {
      latinText: 'test',
      rewriteResults: false,
      offset: 0,
    };

    const mockDish: Partial<DishEntity> = {
      id: '1',
      title: 'Test Dish',
      ingredients: 'ing1, ing2',
      calories: 100,
      cookingTimeSeconds: 1800,
      difficultyLevel: 1,
    };

    it('should stream dish tales successfully', async () => {
      mockMainSearchService.getSearchByLatinText.mockResolvedValue({
        valid: true,
        text: 'test',
      });

      async function* mockGenerator() {
        yield mockDish;
      }

      mockDishService.streamDishTales.mockReturnValue(mockGenerator());

      const stream = await controller.streamDishTales(mockRequest);
      const result = await firstValueFrom(stream);

      expect(result.data).toEqual({
        id: mockDish.id,
        title: mockDish.title,
        ingredients: mockDish.ingredients,
        calories: mockDish.calories,
        cookingTimeSeconds: mockDish.cookingTimeSeconds,
        difficultyLevel: mockDish.difficultyLevel,
      });
    });

    it('should throw BadRequestException when search is invalid', async () => {
      mockMainSearchService.getSearchByLatinText.mockResolvedValue({
        valid: false,
        reason: 'Invalid search',
      });

      await expect(controller.streamDishTales(mockRequest)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getSearchDishTales', () => {
    const mockRequest: RequestDishTalesDto = {
      latinText: 'test',
      rewriteResults: false,
      offset: 0,
    };

    const mockDish: Partial<DishEntity> = {
      id: '1',
      title: 'Test Dish',
      ingredients: 'ing1, ing2',
      calories: 100,
      cookingTimeSeconds: 1800,
      difficultyLevel: 1,
    };

    it('should return search dish tales successfully', async () => {
      mockMainSearchService.getSearchByLatinText.mockResolvedValue({
        valid: true,
        text: 'test',
      });

      mockDishService.ensureDishTales.mockResolvedValue([mockDish]);

      const result = await controller.getSearchDishTales(mockRequest);

      expect(result.dishes).toHaveLength(1);
      expect(result.dishes[0]).toEqual({
        id: mockDish.id,
        title: mockDish.title,
        ingredients: mockDish.ingredients,
        calories: mockDish.calories,
        cookingTimeSeconds: mockDish.cookingTimeSeconds,
        difficultyLevel: mockDish.difficultyLevel,
      });
      expect(result.text).toBe('test');
    });

    it('should throw BadRequestException when search is invalid', async () => {
      mockMainSearchService.getSearchByLatinText.mockResolvedValue({
        valid: false,
        reason: 'Invalid search',
      });

      await expect(controller.getSearchDishTales(mockRequest)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
