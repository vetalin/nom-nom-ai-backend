import { Process, Processor } from '@nestjs/bull';
import { Injectable, Logger } from '@nestjs/common';
import { Job } from 'bull';
import { RunwareService } from '@services/runware.service';
import { S3Service } from '@services/s3.service';
import { Repository } from 'typeorm';
import { DishEntity } from './dish.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { LoggerService } from '../../services/logger.service';

export interface GenerateDishImageJob {
  dishId: string;
  dishTitle: string;
}

@WebSocketGateway()
@Injectable()
@Processor('dish-image-generation')
export class DishImageProcessor {
  @WebSocketServer()
  server: Server;

  private readonly logger: LoggerService;

  constructor(
    private readonly runwareService: RunwareService,
    private readonly s3Service: S3Service,
    @InjectRepository(DishEntity)
    private readonly dishRepository: Repository<DishEntity>,
    logger: LoggerService,
  ) {
    this.logger = logger;
    this.logger.addContext('DishImageProcessor');
  }

  @Process('generate')
  async generateImage(job: Job<GenerateDishImageJob>) {
    try {
      const { dishId, dishTitle } = job.data;
      this.logger.log(`Starting image generation for dish: ${dishTitle}`);

      // Генерируем изображение
      const imageBuffer = await this.runwareService.generateDishImage(
        dishTitle,
      );

      this.logger.log(
        `Received image buffer of size: ${imageBuffer.length} bytes`,
      );

      // Загружаем в S3
      const fileName = `${dishId}-${Date.now()}.webp`;
      const imageUrl = await this.s3Service.uploadImage(
        imageBuffer,
        fileName,
        'image/webp',
      );

      // Обновляем запись в базе данных
      const dish = await this.dishRepository.findOne({ where: { id: dishId } });
      if (dish) {
        // Если есть предыдущее изображение (не дефолтное), удаляем его
        if (dish.imgUrl && dish.imgUrl !== process.env.DEFAULT_DISH_IMAGE_URL) {
          await this.s3Service.deleteImage(dish.imgUrl);
        }

        dish.imgUrl = imageUrl;
        dish.isImageGenerated = true;
        await this.dishRepository.save(dish);

        // Отправляем уведомление через WebSocket
        this.server.emit('dishImageGenerated', {
          dishId,
          imageUrl,
        });
      }

      this.logger.log(`Successfully generated image for dish: ${dishTitle}`);
    } catch (error) {
      this.logger.error(
        `Failed to generate image for job ${job.id}: ${error.message}`,
      );
      throw error;
    }
  }
}
