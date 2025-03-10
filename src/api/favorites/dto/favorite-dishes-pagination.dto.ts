import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ResponseDishTalesDto } from '../../dish/types/responseDishTales.dto';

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
  dishes: ResponseDishTalesDto[];
  nextCursor: string | null;

  constructor(dishes: ResponseDishTalesDto[], nextCursor: string | null) {
    this.dishes = dishes;
    this.nextCursor = nextCursor;
  }
}
