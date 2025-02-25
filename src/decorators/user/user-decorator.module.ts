import { Global, Module } from '@nestjs/common';
import { UserDecoratorService } from './user-decorator.service';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { UserModule } from '../../api/user/user.module';
import { AppContextService } from './app-context.service';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
      }),
    }),
    UserModule,
  ],
  providers: [UserDecoratorService, AppContextService],
  exports: [UserDecoratorService, AppContextService],
})
export class UserDecoratorModule {}
