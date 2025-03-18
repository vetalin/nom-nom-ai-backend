import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DishEntity } from './dish.entity';
import { DishImageProcessor } from './dish-image.processor';
import { RunwareService } from '@services/runware.service';
import { S3Service } from '@services/s3.service';
import { TranslateService } from '@app/services/translate.service';
import { OpenAiService } from '@app/services/openai.service';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from '../../services/logger.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'dish-image-generation',
    }),
    TypeOrmModule.forFeature([DishEntity]),
    ConfigModule,
    LoggerModule,
  ],
  providers: [
    DishImageProcessor,
    RunwareService,
    S3Service,
    TranslateService,
    OpenAiService,
  ],
  exports: [BullModule],
})
export class DishImageModule {}
