import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';

export class RequestDishTalesDto {
  @IsUUID()
  id: string;

  @IsBoolean()
  @IsOptional()
  rewriteResults?: boolean;

  @IsString()
  @IsOptional()
  cursor?: string;
}
