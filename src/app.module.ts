import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { FeedbackModule } from './api/feedback/feedback.module';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { MainSearchModule } from './api/mainSearch/mainSearch.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DishModule } from './api/dish/dish.module';
import { RecipeModule } from './api/recipe/recipe.module';
import { AuthModule } from './api/auth/auth.module';
import { UserModule } from './api/user/user.module';
import { FavoritesModule } from './api/favorites/favorites.module';
import { BullModule } from '@nestjs/bull';
import { DishImageModule } from './api/dish/dish-image.module';
import { EmailModule } from './services/email.module';
import { RedisModule } from './modules/redis.module';
import { SitemapModule } from './api/sitemap/sitemap.module';
import { UserDecoratorModule } from './decorators/user/user-decorator.module';
import { PaymentModule } from './api/payment/payment.module';
import { BackupModule } from './api/backup/backup.module';
import { LoggerModule } from './services/logger.module';
import { LoggerMiddleware } from './middleware/logger.middleware';

@Module({
  imports: [
    LoggerModule,
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MainSearchModule,
    FeedbackModule,
    DishModule,
    DishImageModule,
    RecipeModule,
    UserModule,
    FavoritesModule,
    AuthModule,
    EmailModule,
    SitemapModule,
    PaymentModule,
    BackupModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        redis: {
          host: configService.get('REDIS_HOST'),
          port: configService.get('REDIS_PORT'),
          password: configService.get('REDIS_PASSWORD'),
        },
      }),
      inject: [ConfigService],
    }),
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,
        limit: 4,
      },
      {
        name: 'medium',
        ttl: 10000,
        limit: 12,
      },
      {
        name: 'long',
        ttl: 60000,
        limit: 48,
      },
      {
        name: 'very_long',
        ttl: 3600000,
        limit: 200,
      },
    ]),
    TypeOrmModule.forRootAsync({
      name: 'default',
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DATABASE_HOST'),
        port: configService.get('DATABASE_PORT'),
        username: configService.get('DATABASE_USER'),
        password: configService.get('DATABASE_PASSWORD'),
        database: configService.get('DATABASE_DB'),
        entities: ['dist/**/*.entity{.ts,.js}'],
        synchronize: configService.get('NODE_ENV') === 'development',
        autoLoadEntities: true,
        migrations: [__dirname + '/migrations/**/*{.ts,.js}'],
        seeds: [__dirname + '/seeds/**/*{.ts,.js}'],
        factories: [__dirname + '/factories/**/*{.ts,.js}'],
        cli: {
          migrationsDir: __dirname + '/migrations/',
        },
      }),
    }),
    RedisModule,
    UserDecoratorModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Применяем middleware для всех маршрутов
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
