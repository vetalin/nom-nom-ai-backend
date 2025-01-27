import { z } from 'zod';

export const dishCompletionResponseSchema = z.object({
  title: z.string(),
  ingredients: z.string(),
  calories: z.number(),
  cookingTimeSeconds: z.number(),
  difficultyLevel: z.number(),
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
