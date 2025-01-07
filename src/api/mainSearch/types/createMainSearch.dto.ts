import { IsString, Length } from 'class-validator';

export class CreateMainSearchDto {
  @IsString()
  @Length(3, 256)
  searchText: string;
}
