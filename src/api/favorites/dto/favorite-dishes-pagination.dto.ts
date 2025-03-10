import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { DishEntity } from '../../dish/dish.entity';

export class FavoriteDishesRequestDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  limit?: number = 10;
}

export class FavoriteDishesResponseDto {
  dishes: DishEntity[];
  nextCursor: string | null;

  constructor(dishes: DishEntity[], nextCursor: string | null) {
    this.dishes = dishes;
    this.nextCursor = nextCursor;
  }
}
