import { IsIn, IsString } from 'class-validator';
import {
  OpenAiMessageContent,
  OpenAiMessageRole,
} from '../../../common/openAi.type';

export class ChatMessageDto {
  @IsString()
  @IsIn(['user', 'assistant'])
  role: OpenAiMessageRole;

  @IsString()
  content: OpenAiMessageContent;
}
