import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DishEntity } from './dish.entity';
import { DishService } from './dish.service';
import { DishController } from './dish.controller';
import { ChatGptService } from '@services/chatgpt.service';
import { BullModule } from '@nestjs/bull';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import {
  DishRepositoryProvider,
  FavoritesRepositoryProvider,
  UserRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { MainSearchModule } from '../mainSearch/mainSearch.module';
import { FavoritesService } from '../favorites/favorites.service';
import { FavoritesEntity } from '../favorites/favorites.entity';
import { UserEntity } from '../user/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([DishEntity, FavoritesEntity, UserEntity]),
    BullModule.registerQueue({
      name: 'dish-image-generation',
    }),
    MainSearchModule,
  ],
  providers: [
    createRepositoryProvider(DishEntity, DishRepositoryProvider),
    createRepositoryProvider(FavoritesEntity, FavoritesRepositoryProvider),
    createRepositoryProvider(UserEntity, UserRepositoryProvider),
    DishService,
    ChatGptService,
    FavoritesService,
  ],
  controllers: [DishController],
  exports: [DishService],
})
export class DishModule {}
