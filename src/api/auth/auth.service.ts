import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../user/user.service';
import { comparePassword } from '@utils/passwords';
import { LoginRequestDto } from './types/LoginRequest.dto';
import { TelegramAuthRequestDto } from './types/TelegramAuthRequest.dto';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { RegisterRequestDto } from '../user/types/RegisterRequest.dto';
import { ClerkClient, createClerkClient } from '@clerk/backend';

@Injectable()
export class AuthService {
  private clerk: ClerkClient;

  constructor(
    private jwtService: JwtService,
    private userService: UserService,
    private configService: ConfigService,
  ) {
    this.clerk = createClerkClient({
      secretKey: this.configService.get<string>('CLERK_SECRET_KEY'),
    });
  }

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
    const { tokens } = await this.login({
      email: registerRequestDto.email,
      password: registerRequestDto.password,
    });
    return { user: createdUser, tokens };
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

  async getUserIdFromHeader(headers: string[]): Promise<string | null> {
    const authHeader = headers.find((h) =>
      h.toLowerCase().startsWith('authorization'),
    );
    if (!authHeader) return null;

    const token = authHeader.split(' ')[1];
    if (!token) return null;

    try {
      const { id } = await this.clerk.sessions.getSession(token);
      const session = await this.clerk.sessions.verifySession(id, token);
      return session.userId;
    } catch (error) {
      return null;
    }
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
}
