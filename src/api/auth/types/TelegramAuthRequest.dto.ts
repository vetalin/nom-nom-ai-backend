export class TelegramAuthRequestDto {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  photo_url: string;
  auth_date: number;
  hash: string;
}
