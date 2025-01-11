export type OpenAiMessageRole = 'user' | 'system' | 'assistant';

export type OpenAiMessageContent = string;

export interface OpenAiMessage {
  role: OpenAiMessageRole;
  content: OpenAiMessageContent;
}
