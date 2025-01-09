import { Test, TestingModule } from '@nestjs/testing';
import { DishController } from './dish.controller';
import { DishService } from './dish.service';
import { RequestDishTalesDto } from './types/requestDishTales.dto';
import { ResponseDishTalesDto } from './types/responseDishTales.dto';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DishEntity } from './dish.entity';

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
  let service: DishService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DishController],
      providers: [
        {
          provide: DishService,
          useValue: {
            ensureDishTales: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(DishEntity),
          useValue: {
            findBy() {
              return [];
            },
          },
        },
      ],
    }).compile();

    controller = module.get<DishController>(DishController);
    service = module.get<DishService>(DishService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return dish tales', async () => {
    const requestDishTalesDto: RequestDishTalesDto = {
      searchText: 'test',
      rewriteResults: true,
    };

    const result = [
      new ResponseDishTalesDto('1', 'Dish 1', 'ingredient1, ingredient2'),
      new ResponseDishTalesDto('2', 'Dish 2', 'ingredient1, ingredient2'),
    ];

    jest
      .spyOn(service, 'ensureDishTales')
      .mockResolvedValue(
        result.map((r) => createMockDishEntity(r.id, r.title, r.ingredients)),
      );

    expect(await controller.getSearchDishTales(requestDishTalesDto)).toEqual(
      result,
    );
  });
});
