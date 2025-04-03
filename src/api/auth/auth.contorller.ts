import {
  Controller,
  Post,
  Body,
  Get,
  Request,
  UseGuards,
  Response,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { ValidationPipe } from '@pipes/validation.pipe';
import { LoginRequestDto } from './types/LoginRequest.dto';
import { RefreshTokenRequestDto } from './types/RefreshTokenRequest.dto';
import { RegisterRequestDto } from '../user/types/RegisterRequest.dto';
import { RegisterResponseDto } from '../user/types/RegisterResponse.dto';
import { UserEntity } from '../user/user.entity';
import { TokensResponse } from './types/TokensResponse';
import { EmailVerificationRequestDto } from './types/EmailVerificationRequest.dto';
import { ResetPasswordRequestDto } from './types/ResetPasswordRequest.dto';
import { ResetPasswordConfirmDto } from './types/ResetPasswordConfirm.dto';
import { ChangePasswordDto } from './types/ChangePassword.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthGuard } from '@nestjs/passport';
import { ResendVerificationCodeDto } from './types/ResendVerificationCode.dto';
import { ConfigService } from '@nestjs/config';
import { LoggerService } from '../../services/logger.service';
import { User } from '@app/decorators/user/user.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private configService: ConfigService,
    private logger: LoggerService,
  ) {}

  @Post('login')
  async login(@Body(new ValidationPipe()) body: LoginRequestDto) {
    this.logger.log(
      `Попытка входа пользователя: ${body.email}`,
      'AuthController',
    );

    try {
      const { user, tokens, needEmailVerification } =
        await this.authService.login(body);

      if (needEmailVerification) {
        this.logger.log(
          `Пользователь ${body.email} не подтвердил email`,
          'AuthController',
        );
        return {
          result: false,
          needEmailVerification: needEmailVerification,
        };
      }

      this.logger.log(
        `Успешный вход пользователя: ${user.email}`,
        'AuthController',
      );

      return {
        result: true,
        ...this.getRegisterResponseDto(user, tokens),
      };
    } catch (error) {
      this.logger.error(
        `Ошибка входа пользователя: ${body.email}`,
        error.stack,
        'AuthController',
      );
      throw error;
    }
  }

  @Post('register')
  async register(@Body(new ValidationPipe()) body: RegisterRequestDto) {
    this.logger.log(
      `Попытка регистрации пользователя: ${body.email}`,
      'AuthController',
    );

    try {
      const result = await this.authService.register(body);

      this.logger.log(
        `Успешная регистрация пользователя: ${body.email}`,
        'AuthController',
      );

      return {
        result: true,
        ...result,
      };
    } catch (error) {
      this.logger.error(
        `Ошибка регистрации пользователя: ${body.email}`,
        error.stack,
        'AuthController',
      );
      throw error;
    }
  }

  @Post('email-verification')
  async verifyEmail(
    @Body(new ValidationPipe()) body: EmailVerificationRequestDto,
  ) {
    const result = await this.authService.verifyEmail(body);
    return {
      result: true,
      ...result,
    };
  }

  @Post('refresh')
  async refresh(@Body(new ValidationPipe()) body: RefreshTokenRequestDto) {
    return this.authService.refresh(body.refreshToken);
  }

  @Get('telegram')
  async telegram(@Request() req) {
    const telegramAuthRequestDto = req.query;
    const { user, tokens } = await this.authService.signTelegramJwt(
      telegramAuthRequestDto,
    );
    return this.getRegisterResponseDto(user, tokens);
  }

  @Post('reset-password/request')
  async requestPasswordReset(
    @Body(new ValidationPipe()) body: ResetPasswordRequestDto,
  ) {
    const result = await this.authService.requestPasswordReset(body);
    return {
      result: true,
      ...result,
    };
  }

  @Post('reset-password/confirm')
  async confirmPasswordReset(
    @Body(new ValidationPipe()) body: ResetPasswordConfirmDto,
  ) {
    const result = await this.authService.confirmPasswordReset(body);
    return {
      result: true,
      ...result,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  async changePassword(
    @Request() req,
    @Body(new ValidationPipe()) body: ChangePasswordDto,
    @User('id') userId,
  ) {
    const result = await this.authService.changePassword(
      userId,
      body.currentPassword,
      body.newPassword,
    );
    return {
      result: true,
      ...result,
    };
  }

  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleAuth() {
    // Этот метод не будет вызван, так как Google перенаправит на callback URL
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleAuthCallback(@Request() req, @Response() res) {
    const { user, tokens } = await this.authService.handleSocialAuth(req.user);
    const responseData = this.getRegisterResponseDto(user, tokens);

    // Перенаправляем пользователя на фронтенд с токенами
    const frontendUrl = this.configService.get('FRONTEND_URL');
    return res.redirect(
      `${frontendUrl}/oauth?access_token=${tokens.access_token}&refresh_token=${tokens.refresh_token}`,
    );
  }

  @Get('vkontakte')
  @UseGuards(AuthGuard('vkontakte'))
  async vkAuth() {
    // Этот метод не будет вызван, так как VK перенаправит на callback URL
  }

  @Get('vkontakte/callback')
  @UseGuards(AuthGuard('vkontakte'))
  async vkAuthCallback(@Request() req, @Response() res) {
    const { user, tokens } = await this.authService.handleSocialAuth(req.user);
    this.getRegisterResponseDto(user, tokens);

    // Перенаправляем пользователя на фронтенд с токенами
    const frontendUrl = this.configService.get('FRONTEND_URL');
    return res.redirect(
      `${frontendUrl}/oauth?access_token=${tokens.access_token}&refresh_token=${tokens.refresh_token}`,
    );
  }

  @Get('yandex')
  @UseGuards(AuthGuard('yandex'))
  async yandexAuth() {
    // Этот метод не будет вызван, так как Yandex перенаправит на callback URL
  }

  @Get('yandex/callback')
  @UseGuards(AuthGuard('yandex'))
  async yandexAuthCallback(@Request() req, @Response() res) {
    const { user, tokens } = await this.authService.handleSocialAuth(req.user);

    this.getRegisterResponseDto(user, tokens);

    // Перенаправляем пользователя на фронтенд с токенами
    const frontendUrl = this.configService.get('FRONTEND_URL');
    return res.redirect(
      `${frontendUrl}/oauth?access_token=${tokens.access_token}&refresh_token=${tokens.refresh_token}`,
    );
  }

  @Post('resend-verification-code')
  async resendVerificationCode(
    @Body(new ValidationPipe()) body: ResendVerificationCodeDto,
  ) {
    const result = await this.authService.resendVerificationCode(body);
    return {
      result: true,
      ...result,
    };
  }

  private getRegisterResponseDto(user: UserEntity, tokens: TokensResponse) {
    const registerResponseDto = new RegisterResponseDto();
    registerResponseDto.userId = user.id;
    registerResponseDto.email = user.email;
    registerResponseDto.username = user.username;
    registerResponseDto.avatarUrl = user.photoUrl;
    registerResponseDto.access_token = tokens.access_token;
    registerResponseDto.refresh_token = tokens.refresh_token;
    return registerResponseDto;
  }
}
