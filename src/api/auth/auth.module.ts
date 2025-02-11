import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { AuthController } from './auth.contorller';
import { UserModule } from '../user/user.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LocalStrategy } from './local.strategy';
import { EmailModule } from '../../services/email.module';
import { GoogleStrategy } from './strategies/google.strategy';
import { VkStrategy } from './strategies/vk.strategy';
import { YandexStrategy } from './strategies/yandex.strategy';

@Module({
  controllers: [AuthController],
  imports: [
    PassportModule,
    UserModule,
    EmailModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: '15m',
        },
      }),
    }),
  ],
  providers: [
    AuthService,
    JwtStrategy,
    LocalStrategy,
    // GoogleStrategy,
    // VkStrategy,
    // YandexStrategy,
  ],
  exports: [AuthService],
})
export class AuthModule {}
