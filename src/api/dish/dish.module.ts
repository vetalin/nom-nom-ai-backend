import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DishEntity } from './dish.entity';
import { DishService } from './dish.service';
import { DishController } from './dish.controller';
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
import { OpenAiService } from '@services/openai.service';
import { FingerprintService } from '@services/fingerprint.service';
import { FingerprintLimitGuard } from '@guards/fingerprint-limit.guard';
import { RecipeEntity } from '../recipe/recipe.entity';
import { LoggerModule } from '../../services/logger.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DishEntity,
      FavoritesEntity,
      UserEntity,
      RecipeEntity,
    ]),
    BullModule.registerQueue({
      name: 'dish-image-generation',
    }),
    MainSearchModule,
    LoggerModule,
  ],
  providers: [
    createRepositoryProvider(DishEntity, DishRepositoryProvider),
    createRepositoryProvider(FavoritesEntity, FavoritesRepositoryProvider),
    createRepositoryProvider(UserEntity, UserRepositoryProvider),
    DishService,
    FavoritesService,
    OpenAiService,
    FingerprintService,
    FingerprintLimitGuard,
  ],
  controllers: [DishController],
  exports: [DishService],
})
export class DishModule {}
