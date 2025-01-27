import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

export class RequestDishTalesDto {
  @IsString()
  latinText: string;

  @IsOptional()
  @IsBoolean()
  rewriteResults?: boolean;

  @IsOptional()
  @IsNumber()
  offset?: number;
}
