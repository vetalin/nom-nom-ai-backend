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
import { ResendVerificationCodeDto } from './types/ResendVerificationCode.dto';
import { Redis } from 'ioredis';
import { createHmac } from 'crypto';

type DecodedTokenJson = Record<string, string | number>;
type EncodedSignToken = string;

@Injectable()
export class AuthService {
  // Prefix for Redis keys
  private readonly VERIFICATION_CODE_PREFIX = 'verification_code_sent:';

  constructor(
    private jwtService: JwtService,
    private userService: UserService,
    private configService: ConfigService,
    private emailService: EmailService,
    private redis: Redis,
  ) {}

  decodeToken(token: string): DecodedTokenJson | null {
    try {
      return JSON.parse(Buffer.from(token, 'base64').toString());
    } catch (error) {
      return null;
    }
  }

  private encodeToken(decodedTokenJson: DecodedTokenJson): EncodedSignToken {
    const urlWithParams = Object.entries(decodedTokenJson)
      .filter(([key]) => key.startsWith('vk_'))
      .sort(([key1], [key2]) => key1.localeCompare(key2))
      .map(([key, value]) => `${key}=${value}`)
      .join('&');

    const secretKey = this.configService.get<string>('VK_APP_SECRET_KEY');
    if (!secretKey) {
      throw new UnauthorizedException('VK_APP_SECRET_KEY is not defined');
    }

    return createHmac('sha256', secretKey)
      .update(urlWithParams)
      .digest()
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=$/, '');
  }

  private checkTTLToken(decodedTokenJson: DecodedTokenJson): boolean {
    // one hour
    const ttl = 3600000;
    const timestamp = decodedTokenJson.vk_ts as number;
    return Date.now() - timestamp < ttl;
  }

  private checkSignature(
    token: EncodedSignToken,
    signFromParams: string,
  ): boolean {
    return token === signFromParams;
  }

  private validateVKToken(token: string): boolean {
    const decodedTokenJson = this.decodeToken(token);
    if (!decodedTokenJson) {
      return false;
    }

    const isFreshToken = this.checkTTLToken(decodedTokenJson);
    if (!isFreshToken) {
      return false;
    }

    const encodedTokenSignature = this.encodeToken(decodedTokenJson);
    return this.checkSignature(
      encodedTokenSignature,
      decodedTokenJson.sign as string,
    );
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

    // Check if the user's email is verified
    if (!user.isEmailVerified) {
      return {
        needEmailVerification: loginRequest.email,
      };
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
    // Check if a user with this email already exists
    const existingUser = await this.userService.findUser(
      registerRequestDto.email,
    );

    // If the user exists but the email is not verified, resend the verification code
    if (existingUser && !existingUser.isEmailVerified) {
      return this.resendVerificationCode({ email: existingUser.email });
    }

    const createdUser = await this.userService.createUser(registerRequestDto);

    // Generate verification code
    const verificationCode = Math.floor(
      100000 + Math.random() * 900000,
    ).toString();
    const verificationCodeExpires = new Date();
    verificationCodeExpires.setHours(verificationCodeExpires.getHours() + 1);

    if (process.env.NODE_ENV !== 'production') {
      console.log({ verificationCode });
    }

    // Save verification code
    await this.userService.updateUser(createdUser.id, {
      verificationCode,
      verificationCodeExpires,
    });

    // Send code to email
    await this.emailService.sendVerificationCode(
      createdUser.email,
      verificationCode,
    );

    // Save the code sending time in Redis
    const redisKey = this.getVerificationCodeKey(createdUser.email);
    await this.redis.set(redisKey, Date.now().toString());

    // Return only the message about successful registration
    return {
      message:
        'Registration successful. Please check your email for verification.',
      email: createdUser.email,
    };
  }

  async verifyEmail(verificationDto: EmailVerificationRequestDto) {
    const user = await this.userService.findUser(verificationDto.email);

    if (!user) {
      throw new BadRequestException({
        message: 'User not found',
        key: 'user_not_found',
      });
    }

    if (user.isEmailVerified) {
      throw new BadRequestException({
        message: 'Email already verified',
        key: 'email_already_verified',
      });
    }

    if (!user.verificationCode || !user.verificationCodeExpires) {
      throw new BadRequestException({
        message: 'Verification code not found',
        key: 'verification_code_not_found',
      });
    }

    if (new Date() > user.verificationCodeExpires) {
      throw new BadRequestException({
        message: 'Verification code has expired',
        key: 'verification_code_expired',
      });
    }

    if (user.verificationCode !== verificationDto.code) {
      throw new BadRequestException({
        message: 'Invalid verification code',
        key: 'invalid_verification_code',
      });
    }

    // Confirm email
    await this.userService.updateUser(user.id, {
      isEmailVerified: true,
      verificationCode: null,
      verificationCodeExpires: null,
    });

    // Generate tokens
    const payload = { email: user.email, sub: user.id };
    const tokens = {
      access_token: this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(payload, { expiresIn: '30d' }),
    };

    return {
      message: 'Email successfully verified',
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

    const newRefreshToken = this.jwtService.sign(
      { email: payload.email, sub: payload.sub, username: payload.username },
      { expiresIn: '30d' },
    );

    return {
      access_token: newAccessToken,
      refresh_token: newRefreshToken,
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

  getUserIdFromHeader(headers: string[], query?: any): string | null {
    // First check the headers
    const foundBearerHeader = headers.find((header) =>
      header.includes('Bearer'),
    );
    const foundVKHeader = headers.find((header) => header.includes('VK'));

    let token = null;

    if (foundBearerHeader) {
      const [_, headerToken] = foundBearerHeader.split(' ');
      token = headerToken;
    } else if (foundVKHeader) {
      const [_, headerToken] = foundVKHeader.split(' ');
      if (this.validateVKToken(headerToken)) {
        const decodedToken = this.decodeToken(headerToken);
        if (decodedToken && decodedToken.vk_user_id) {
          return decodedToken.vk_user_id.toString();
        }
      }
    }
    // Если токен не найден в заголовках и есть query параметры, проверяем их
    else if (query && query.authorization) {
      token = query.authorization;
    }

    if (!token) {
      return null;
    }

    const payload = this.jwtService.decode(token);
    return payload?.sub || null;
  }

  private telegramValidateUser(telegramAuthRequestDto: TelegramAuthRequestDto) {
    const { hash, ...rest } = telegramAuthRequestDto;

    // Sort data by keys and create a string
    const checkString = Object.keys(rest)
      .sort()
      .map((key) => `${key}=${rest[key]}`)
      .join('\n');

    // Generate secret key
    const secretKey = crypto
      .createHash('sha256')
      .update(this.configService.get('TELEGRAM_BOT_TOKEN'))
      .digest();

    // Calculate hash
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
        message: 'User with this email not found',
        key: 'user_not_found',
      });
    }

    // Generate token for password reset
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date();
    expires.setHours(expires.getHours() + 1); // Token valid for 1 hour

    // Save token in database
    await this.userService.updateUser(user.id, {
      resetPasswordToken: token,
      resetPasswordExpires: expires,
    });

    // Send email with reset link
    await this.emailService.sendPasswordResetEmail(user.email, token);

    return {
      message: 'Password reset instructions have been sent to your email',
    };
  }

  async confirmPasswordReset(resetConfirmDto: ResetPasswordConfirmDto) {
    const user = await this.userService.findUserByResetToken(
      resetConfirmDto.token,
    );

    if (!user || !user.resetPasswordExpires) {
      throw new BadRequestException({
        message: 'Invalid or expired password reset token',
        key: 'invalid_reset_token',
      });
    }

    if (new Date() > user.resetPasswordExpires) {
      throw new BadRequestException({
        message: 'Token has expired',
        key: 'token_expired',
      });
    }

    // Update password and clear token
    const hashedPassword = await hashPassword(resetConfirmDto.newPassword);
    await this.userService.updateUser(user.id, {
      password: hashedPassword,
      resetPasswordToken: null,
      resetPasswordExpires: null,
    });

    return {
      message: 'Password successfully changed',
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
        message: 'User not found',
        key: 'user_not_found',
      });
    }

    const isPasswordValid = await comparePassword(
      currentPassword,
      user.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException({
        message: 'Invalid current password',
        key: 'invalid_current_password',
      });
    }

    const hashedPassword = await hashPassword(newPassword);
    await this.userService.updateUser(user.id, {
      password: hashedPassword,
    });

    return {
      message: 'Password successfully changed',
    };
  }

  async handleSocialAuth(socialUser: SocialAuthResponseDto) {
    // Check if user with this email exists
    let user = await this.userService.findUser(socialUser.email);

    if (!user) {
      // If user doesn't exist, create a new one
      user = await this.userService.createUser({
        email: socialUser.email,
        password: crypto.randomBytes(32).toString('hex'), // Generate random password
        isEmailVerified: true, // Email already verified through social network
      });
    }

    // Generate JWT tokens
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

  async resendVerificationCode(resendDto: ResendVerificationCodeDto) {
    const user = await this.userService.findUser(resendDto.email);

    if (!user) {
      throw new BadRequestException({
        message: 'User not found',
        key: 'user_not_found',
      });
    }

    if (user.isEmailVerified) {
      throw new BadRequestException({
        message: 'Email already verified',
        key: 'email_already_verified',
      });
    }

    // Check if enough time has passed since the last code was sent
    const redisKey = this.getVerificationCodeKey(user.email);
    const lastSentTimeStr = await this.redis.get(redisKey);

    if (lastSentTimeStr) {
      const lastSentTime = parseInt(lastSentTimeStr);
      const currentTime = Date.now();
      const secondsPassed = Math.floor((currentTime - lastSentTime) / 1000);

      // If less than 30 seconds have passed since the last send
      if (secondsPassed < 30) {
        throw new BadRequestException({
          message: `Please wait ${
            30 - secondsPassed
          } seconds before requesting a new code`,
          key: 'code_resend_timeout',
          remainingSeconds: 30 - secondsPassed,
        });
      }
    }

    // Generate new verification code
    const verificationCode = Math.floor(
      100000 + Math.random() * 900000,
    ).toString();
    const verificationCodeExpires = new Date();
    verificationCodeExpires.setHours(verificationCodeExpires.getHours() + 1);

    // Save new verification code
    await this.userService.updateUser(user.id, {
      verificationCode,
      verificationCodeExpires,
    });

    // Send code to email
    await this.emailService.sendVerificationCode(user.email, verificationCode);

    // Update last sent time in Redis
    await this.redis.set(redisKey, Date.now().toString());
    // Set TTL for Redis key (e.g., 1 hour)
    await this.redis.expire(redisKey, 3600);

    return {
      message: 'Verification code has been resent. Please check your email.',
      email: user.email,
    };
  }

  // Helper method for forming Redis key
  private getVerificationCodeKey(email: string): string {
    return `${this.VERIFICATION_CODE_PREFIX}${email}`;
  }
}
