import { IsString, Length } from 'class-validator';

export class RequestDishTalesDto {
  @IsString()
  @Length(3, 256)
  searchText: string;
}
