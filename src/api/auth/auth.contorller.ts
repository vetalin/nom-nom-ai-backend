import { Controller, Post, Body } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { LoginRequestDto } from './types/LoginRequest.dto';
import { RefreshTokenRequestDto } from './types/RefreshTokenRequest.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  async login(@Body(new ValidationPipe()) body: LoginRequestDto) {
    return this.authService.login(body);
  }

  @Post('refresh')
  async refresh(@Body(new ValidationPipe()) body: RefreshTokenRequestDto) {
    return this.authService.refresh(body.refreshToken);
  }
}
