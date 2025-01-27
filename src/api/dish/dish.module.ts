import { Module } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { DishService } from './dish.service';
import { DishController } from './dish.controller';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import { DishEntity } from './dish.entity';
import { DishRepositoryProvider } from '../../constants/repositoriesProviders';
import { MainSearchModule } from '../mainSearch/mainSearch.module';

@Module({
  imports: [MainSearchModule],
  providers: [
    createRepositoryProvider(DishEntity, DishRepositoryProvider),
    DishService,
    ChatGptService,
  ],
  controllers: [DishController],
})
export class DishModule {}
