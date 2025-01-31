import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DishEntity } from './dish.entity';
import { DishService } from './dish.service';
import { DishController } from './dish.controller';
import { ChatGptService } from '@services/chatgpt.service';
import { BullModule } from '@nestjs/bull';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import { DishRepositoryProvider } from '../../constants/repositoriesProviders';
import { MainSearchModule } from '../mainSearch/mainSearch.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([DishEntity]),
    BullModule.registerQueue({
      name: 'dish-image-generation',
    }),
    MainSearchModule,
  ],
  providers: [
    createRepositoryProvider(DishEntity, DishRepositoryProvider),
    DishService,
    ChatGptService,
  ],
  controllers: [DishController],
  exports: [DishService],
})
export class DishModule {}
