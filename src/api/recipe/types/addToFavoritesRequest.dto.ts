import { IsUUID } from 'class-validator';

export class AddToFavoritesRequestDto {
  @IsUUID()
  recipeId: string;
}
