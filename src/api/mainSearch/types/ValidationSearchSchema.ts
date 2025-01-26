import { z } from 'zod';

export const validationSearchSchema = z.object({
  isValid: z.boolean(),
});

export type ValidationSearchSchema = z.infer<typeof validationSearchSchema>;
