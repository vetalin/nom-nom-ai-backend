import { Controller, Post, Body, Get, Request } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { LoginRequestDto } from './types/LoginRequest.dto';
import { RefreshTokenRequestDto } from './types/RefreshTokenRequest.dto';
import { TelegramAuthRequestDto } from './types/TelegramAuthRequest.dto';
import { RegisterRequestDto } from '../user/types/RegisterRequest.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  async login(@Body(new ValidationPipe()) body: LoginRequestDto) {
    return this.authService.login(body);
  }

  @Post('register')
  async register(@Body(new ValidationPipe()) body: RegisterRequestDto) {
    return this.authService.register(body);
  }

  @Post('refresh')
  async refresh(@Body(new ValidationPipe()) body: RefreshTokenRequestDto) {
    return this.authService.refresh(body.refreshToken);
  }

  @Get('telegram')
  async telegram(@Request() req) {
    const telegramAuthRequestDto = req.query;
    console.log({ req });
    return this.authService.signTelegramJwt(telegramAuthRequestDto);
  }

  @Get('telegram-url')
  async telegramUrl() {
    return {
      url: this.authService.getTelegramAuthUrl(),
    };
  }
}
