import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../user/user.service';
import { comparePassword, hashPassword } from '@utils/passwords';
import { LoginRequestDto } from './types/LoginRequest.dto';
import { TelegramAuthRequestDto } from './types/TelegramAuthRequest.dto';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { RegisterRequestDto } from '../user/types/RegisterRequest.dto';
import { EmailService } from '../../services/email.service';
import { EmailVerificationRequestDto } from './types/EmailVerificationRequest.dto';
import { ResetPasswordRequestDto } from './types/ResetPasswordRequest.dto';
import { ResetPasswordConfirmDto } from './types/ResetPasswordConfirm.dto';
import { SocialAuthResponseDto } from './types/SocialAuthResponse.dto';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private userService: UserService,
    private configService: ConfigService,
    private emailService: EmailService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.userService.findUser(email);
    if (!user) {
      return null;
    }
    const passwordIsValid = await comparePassword(pass, user.password);
    if (!passwordIsValid) {
      return null;
    }
    const { password, ...result } = user;
    return result;
  }

  async login(loginRequest: LoginRequestDto) {
    const user = await this.validateUser(
      loginRequest.email,
      loginRequest.password,
    );

    if (!user) {
      throw new BadRequestException({
        message: 'Invalid email or password',
        key: 'invalid_credentials',
      });
    }

    const payload = { email: user.email, sub: user.id };
    const tokens = {
      access_token: this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(payload, { expiresIn: '30d' }),
    };
    return {
      tokens,
      user,
    };
  }

  async register(registerRequestDto: RegisterRequestDto) {
    const createdUser = await this.userService.createUser(registerRequestDto);

    // Генерируем код верификации
    const verificationCode = Math.floor(
      100000 + Math.random() * 900000,
    ).toString();
    const verificationCodeExpires = new Date();
    verificationCodeExpires.setHours(verificationCodeExpires.getHours() + 1);

    // Сохраняем код верификации
    await this.userService.updateUser(createdUser.id, {
      verificationCode,
      verificationCodeExpires,
    });

    // Отправляем код на email
    await this.emailService.sendVerificationCode(
      createdUser.email,
      verificationCode,
    );

    // Возвращаем только сообщение об успешной регистрации
    return {
      message:
        'Регистрация успешна. Проверьте вашу почту для подтверждения email.',
      email: createdUser.email,
    };
  }

  async verifyEmail(verificationDto: EmailVerificationRequestDto) {
    const user = await this.userService.findUser(verificationDto.email);

    if (!user) {
      throw new BadRequestException({
        message: 'Пользователь не найден',
        key: 'user_not_found',
      });
    }

    if (user.isEmailVerified) {
      throw new BadRequestException({
        message: 'Email уже подтвержден',
        key: 'email_already_verified',
      });
    }

    if (!user.verificationCode || !user.verificationCodeExpires) {
      throw new BadRequestException({
        message: 'Код подтверждения не найден',
        key: 'verification_code_not_found',
      });
    }

    if (new Date() > user.verificationCodeExpires) {
      throw new BadRequestException({
        message: 'Срок действия кода истек',
        key: 'verification_code_expired',
      });
    }

    if (user.verificationCode !== verificationDto.code) {
      throw new BadRequestException({
        message: 'Неверный код подтверждения',
        key: 'invalid_verification_code',
      });
    }

    // Подтверждаем email
    await this.userService.updateUser(user.id, {
      isEmailVerified: true,
      verificationCode: null,
      verificationCodeExpires: null,
    });

    // Генерируем токены
    const payload = { email: user.email, sub: user.id };
    const tokens = {
      access_token: this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(payload, { expiresIn: '30d' }),
    };

    return {
      message: 'Email успешно подтвержден',
      tokens,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        avatarUrl: user.photoUrl,
      },
    };
  }

  refresh(refreshToken: string) {
    const isValid = this.jwtService.verify(refreshToken);

    if (!isValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const payload = this.jwtService.decode(refreshToken);
    const newAccessToken = this.jwtService.sign(
      { email: payload.email, sub: payload.sub, username: payload.username },
      { expiresIn: '15m' },
    );

    return {
      access_token: newAccessToken,
    };
  }

  async signTelegramJwt(telegramAuthRequestDto: TelegramAuthRequestDto) {
    const isVerified = this.telegramValidateUser(telegramAuthRequestDto);
    if (!isVerified) {
      throw new UnauthorizedException('Invalid telegram data');
    }

    const user = await this.userService.ensureTelegramUser(
      telegramAuthRequestDto,
    );

    const payload = {
      username: telegramAuthRequestDto.username,
      sub: user.id,
    };
    const tokens = {
      access_token: this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(payload, { expiresIn: '30d' }),
    };

    return { user, tokens };
  }

  getUserIdFromHeader(headers: string[]): string | null {
    const foundBearerHeader = headers.find((header) =>
      header.includes('Bearer'),
    );
    if (!foundBearerHeader) {
      return null;
    }
    const [_, token] = foundBearerHeader.split(' ');
    const payload = this.jwtService.decode(token);
    return payload.sub;
  }

  private telegramValidateUser(telegramAuthRequestDto: TelegramAuthRequestDto) {
    const { hash, ...rest } = telegramAuthRequestDto;

    // Сортируем данные по ключам и создаём строку
    const checkString = Object.keys(rest)
      .sort()
      .map((key) => `${key}=${rest[key]}`)
      .join('\n');

    // Генерируем секретный ключ
    const secretKey = crypto
      .createHash('sha256')
      .update(this.configService.get('TELEGRAM_BOT_TOKEN'))
      .digest();

    // Считаем хэш
    const calculatedHash = crypto
      .createHmac('sha256', secretKey)
      .update(checkString)
      .digest('hex');

    return calculatedHash === hash;
  }

  async requestPasswordReset(resetPasswordDto: ResetPasswordRequestDto) {
    const user = await this.userService.findUser(resetPasswordDto.email);
    if (!user) {
      throw new BadRequestException({
        message: 'Пользователь с таким email не найден',
        key: 'user_not_found',
      });
    }

    // Генерируем токен для сброса пароля
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date();
    expires.setHours(expires.getHours() + 1); // Токен действителен 1 час

    // Сохраняем токен в базе
    await this.userService.updateUser(user.id, {
      resetPasswordToken: token,
      resetPasswordExpires: expires,
    });

    // Отправляем письмо со ссылкой для сброса
    await this.emailService.sendPasswordResetEmail(user.email, token);

    return {
      message: 'Инструкции по сбросу пароля отправлены на ваш email',
    };
  }

  async confirmPasswordReset(resetConfirmDto: ResetPasswordConfirmDto) {
    const user = await this.userService.findUserByResetToken(
      resetConfirmDto.token,
    );

    if (!user || !user.resetPasswordExpires) {
      throw new BadRequestException({
        message: 'Неверный или устаревший токен сброса пароля',
        key: 'invalid_reset_token',
      });
    }

    if (new Date() > user.resetPasswordExpires) {
      throw new BadRequestException({
        message: 'Срок действия токена истек',
        key: 'token_expired',
      });
    }

    // Обновляем пароль и очищаем токен
    const hashedPassword = await hashPassword(resetConfirmDto.newPassword);
    await this.userService.updateUser(user.id, {
      password: hashedPassword,
      resetPasswordToken: null,
      resetPasswordExpires: null,
    });

    return {
      message: 'Пароль успешно изменен',
    };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.userService.findUser(userId);

    if (!user) {
      throw new BadRequestException({
        message: 'Пользователь не найден',
        key: 'user_not_found',
      });
    }

    const isPasswordValid = await comparePassword(
      currentPassword,
      user.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException({
        message: 'Неверный текущий пароль',
        key: 'invalid_current_password',
      });
    }

    const hashedPassword = await hashPassword(newPassword);
    await this.userService.updateUser(user.id, {
      password: hashedPassword,
    });

    return {
      message: 'Пароль успешно изменен',
    };
  }

  async handleSocialAuth(socialUser: SocialAuthResponseDto) {
    // Проверяем, существует ли пользователь с таким email
    let user = await this.userService.findUser(socialUser.email);

    if (!user) {
      // Если пользователь не существует, создаем нового
      user = await this.userService.createUser({
        email: socialUser.email,
        password: crypto.randomBytes(32).toString('hex'), // Генерируем случайный пароль
        isEmailVerified: true, // Email уже подтвержден через соц. сеть
      });
    }

    // Генерируем JWT токены
    const payload = { email: user.email, sub: user.id };
    const tokens = {
      access_token: this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(payload, { expiresIn: '30d' }),
    };

    return {
      user,
      tokens,
    };
  }
}
