import { z } from 'zod';

export const dishCompletionResponseSchema = z.object({
  title: z.string().describe('Название блюда'),
  ingredients: z
    .string()
    .describe('Ингредиенты в виде строки через запятую, без граммовок'),
  calories: z.number().describe('Калорийность в ккал'),
  cookingTimeSeconds: z.number().describe('Время приготовления в секундах'),
  difficultyLevel: z
    .number()
    .describe(
      'Уровень сложности приготовления блюда от 1 до 5, где 1 - это очень легко, а 5 - это невероятно сложно.',
    ),
});

export const dishesResponseSchema = z
  .object({
    dishes: z.array(dishCompletionResponseSchema),
  })
  .strict();

export type DishCompletionResponse = z.infer<
  typeof dishCompletionResponseSchema
>;
export type DishesResponse = z.infer<typeof dishesResponseSchema>;
