import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

export class RequestDishTalesDto {
  @IsString()
  uriText: string;

  @IsOptional()
  @IsBoolean()
  rewriteResults?: boolean;
}
