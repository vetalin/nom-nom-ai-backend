import { z } from 'zod';

export const recipeCompletionResponseSchema = z.object({
  ingredients: z
    .string()
    .describe('Ингредиенты, с граммовками в формате markdown'),
  recipe: z.string().describe('Текст рецепта в формате markdown'),
});

export type RecipeCompletionResponse = z.infer<
  typeof recipeCompletionResponseSchema
>;
