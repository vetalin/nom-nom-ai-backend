import { Test, TestingModule } from '@nestjs/testing';
import { RecipeController } from './recipe.controller';
import { ChatGptService } from '../../services/chatgpt.service';
import { RequestRecipeForDishDto } from './types/requestRecipeForDish.dto';
import { ResponseRecipeForDishDto } from './types/responseRecipeForDish.dto';
import { RecipeService } from './recipe.service';
import { RecipeEntity } from './recipe.entity';
import { createMockDishEntity } from '../dish/dish.controller.spec';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DishEntity } from '../dish/dish.entity';
import { FavoritesService } from '../favorites/favorites.service';
import { AuthService } from '../auth/auth.service';

const dishId = '5d8bf3c0-af6d-45ed-9042-7fea939cfa8d';
const dishMock = createMockDishEntity(
  dishId,
  'Dish 1',
  'ingredient1, ingredient2',
);
const recipeGptMock =
  'Рецепт довольно прост: немного уропу: кошачью жепу, каплю крови девственницы, кусочек мозга, каплю слез, каплю пота, каплю слюны';

const RecipeResponseMock = {
  id: '5d8bf3c0-af6d-45ed-9042-7fea939cfa8t',
  dish: dishMock,
  recipe: recipeGptMock,
};

export const createMockRecipeEntity = (
  id = RecipeResponseMock.id,
  dish = dishMock,
  recipe = recipeGptMock,
) => {
  const entity = new RecipeEntity();
  entity.id = id;
  entity.dish = dish;
  entity.recipe = recipe;
  return entity;
};

describe('RecipeController', () => {
  let controller: RecipeController;
  let chatGptService: ChatGptService;
  let recipeService: RecipeService;
  let authService: AuthService;
  let favoritesService: FavoritesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RecipeController],
      providers: [
        {
          provide: ChatGptService,
          useValue: {
            createCompletion: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(DishEntity),
          useValue: {
            findOneBy({ id }: { id: string }) {
              if (id === dishId) {
                return dishMock;
              }
              return null;
            },
          },
        },
        {
          provide: getRepositoryToken(RecipeEntity),
          useValue: {
            findOne() {
              return createMockRecipeEntity();
            },
          },
        },
        {
          provide: RecipeService,
          useValue: {
            ensureRecipeForDish: jest.fn(),
          },
        },
        {
          provide: AuthService,
          useValue: {
            getUserIdFromHeader: jest.fn(),
          },
        },
        {
          provide: FavoritesService,
          useValue: {
            isFavoriteExists: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<RecipeController>(RecipeController);
    chatGptService = module.get<ChatGptService>(ChatGptService);
    recipeService = module.get<RecipeService>(RecipeService);
    authService = module.get<AuthService>(AuthService);
    favoritesService = module.get<FavoritesService>(FavoritesService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('method getRecipeForDish should be defined', () => {
    expect(controller.getRecipeForDish).toBeDefined();
  });

  it('method getRecipeForDish works with service mock', async () => {
    jest
      .spyOn(recipeService, 'ensureRecipeForDish')
      .mockResolvedValue(createMockRecipeEntity());

    jest.spyOn(authService, 'getUserIdFromHeader').mockReturnValue(null);

    const requestRecipeForDish = new RequestRecipeForDishDto();
    requestRecipeForDish.dishId = dishId;

    const mockRequest = {
      rawHeaders: [],
    };

    const resultRecipe = await controller.getRecipeForDish(
      mockRequest,
      requestRecipeForDish,
    );

    const expectedRecipe = new ResponseRecipeForDishDto();
    expectedRecipe.id = RecipeResponseMock.id;
    expectedRecipe.dishId = RecipeResponseMock.dish.id;
    expectedRecipe.recipe = RecipeResponseMock.recipe;
    expect(resultRecipe).toEqual(expectedRecipe);
  });
});
