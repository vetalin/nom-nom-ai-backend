import { IsString, Length, MinLength } from 'class-validator';

export class CreateMainSearchDto {
  @IsString()
  @MinLength(3)
  searchText: string;
}
