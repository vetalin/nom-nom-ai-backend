import { IsUUID } from 'class-validator';

export class RequestRecipeForDishDto {
  @IsUUID()
  dishId: string;
}
