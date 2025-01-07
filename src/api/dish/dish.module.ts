import { Module } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { DishService } from './dish.service';
import { DishController } from './dish.controller';

@Module({
  imports: [],
  providers: [DishService, ChatGptService],
  controllers: [DishController],
})
export class DishModule {}
