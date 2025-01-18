export class RegisterResponseDto {
  userId: string;
  username?: string;
  email?: string;
  avatarUrl?: string;
  access_token: string;
  refresh_token: string;
}
