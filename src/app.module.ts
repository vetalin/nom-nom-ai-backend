import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FeedbackModule } from './api/feedback/feedback.module';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { PuzzleModule } from './api/puzzle/puzzle.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as process from 'node:process';
import { PuzzleEntity } from './api/puzzle/puzzle.entity';

@Module({
  imports: [
    PuzzleModule,
    FeedbackModule,
    ConfigModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,
        limit: 1,
      },
      {
        name: 'medium',
        ttl: 10000,
        limit: 4,
      },
      {
        name: 'long',
        ttl: 60000,
        limit: 24,
      },
    ]),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'localhost',
      port: 5432,
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      entities: [PuzzleEntity],
      synchronize: process.env.NODE_ENV === 'development',
    }),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
