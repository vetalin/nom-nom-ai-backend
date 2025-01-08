import { Module } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { DishService } from './dish.service';
import { DishController } from './dish.controller';
import { dishProviders } from './dish.provider';

@Module({
  imports: [],
  providers: [...dishProviders, DishService, ChatGptService],
  controllers: [DishController],
})
export class DishModule {}
