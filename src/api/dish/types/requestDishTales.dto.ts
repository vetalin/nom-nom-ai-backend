import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class RequestDishTalesDto {
  @IsString()
  uriText: string;

  @IsBoolean()
  @IsOptional()
  rewriteResults?: boolean;

  @IsString()
  @IsOptional()
  cursor?: string;
}
