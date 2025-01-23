import { IsBoolean, IsString, Length, IsOptional, IsNumber, Min } from 'class-validator';

export class RequestDishTalesDto {
  @IsString()
  @Length(3, 256)
  searchText: string;

  @IsBoolean()
  @IsOptional()
  rewriteResults?: boolean;

  @IsNumber()
  @IsOptional()
  @Min(0)
  offset?: number = 0;
}
