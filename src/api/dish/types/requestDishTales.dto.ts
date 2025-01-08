import { IsBoolean, IsString, Length, IsOptional } from 'class-validator';

export class RequestDishTalesDto {
  @IsString()
  @Length(3, 256)
  searchText: string;

  @IsBoolean()
  @IsOptional()
  rewriteResults?: boolean;
}
