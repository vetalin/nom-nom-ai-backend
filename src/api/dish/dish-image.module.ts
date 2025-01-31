import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DishEntity } from './dish.entity';
import { DishImageProcessor } from './dish-image.processor';
import { StableDiffusionService } from '@services/stable-diffusion.service';
import { S3Service } from '@services/s3.service';
import { TranslateService } from '@app/services/translate.service';
import { ChatGptService } from '@app/services/chatgpt.service';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'dish-image-generation',
    }),
    TypeOrmModule.forFeature([DishEntity]),
  ],
  providers: [
    DishImageProcessor,
    StableDiffusionService,
    S3Service,
    TranslateService,
    ChatGptService,
  ],
  exports: [BullModule],
})
export class DishImageModule {}
