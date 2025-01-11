import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ChatMessageDto } from './chatMessage.dto';

export class RequestChatResponseDto {
  @IsUUID()
  recipeId: string;

  @IsOptional()
  @ValidateNested()
  messages?: ChatMessageDto[];

  @IsString()
  @MaxLength(2000)
  message: string;
}
