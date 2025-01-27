import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class RequestDishTalesDto {
  @IsString()
  @Length(3, 256)
  latinText: string;

  @IsOptional()
  @IsBoolean()
  rewriteResults?: boolean;

  @IsOptional()
  @IsNumber()
  offset?: number;
}
