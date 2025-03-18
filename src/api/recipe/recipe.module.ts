import { Module } from '@nestjs/common';
import { RecipeController } from './recipe.controller';
import { RecipeService } from './recipe.service';
import { RecipeChatController } from './recipe-chat.controller';
import { RecipeChatService } from './recipe-chat.service';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import { RecipeEntity } from './recipe.entity';
import {
  DishRepositoryProvider,
  RecipeChatRepositoryProvider,
  RecipeRepositoryProvider,
} from '../../constants/repositoriesProviders';
import { DishEntity } from '../dish/dish.entity';
import { FavoritesModule } from '../favorites/favorites.module';
import { AuthModule } from '../auth/auth.module';
import { RecipeChatEntity } from './recipe-chat.entity';
import { UserEntity } from '../user/user.entity';
import { UserRepositoryProvider } from '../../constants/repositoriesProviders';
import { OpenAiService } from '../../services/openai.service';
import { FingerprintService } from '@services/fingerprint.service';
import { FingerprintLimitGuard } from '@guards/fingerprint-limit.guard';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from '../../services/logger.module';

@Module({
  imports: [
    FavoritesModule,
    AuthModule,
    TypeOrmModule.forFeature([
      RecipeEntity,
      DishEntity,
      RecipeChatEntity,
      UserEntity,
    ]),
    LoggerModule,
  ],
  controllers: [RecipeController, RecipeChatController],
  providers: [
    createRepositoryProvider(RecipeEntity, RecipeRepositoryProvider),
    createRepositoryProvider(DishEntity, DishRepositoryProvider),
    createRepositoryProvider(RecipeChatEntity, RecipeChatRepositoryProvider),
    createRepositoryProvider(UserEntity, UserRepositoryProvider),
    RecipeService,
    RecipeChatService,
    OpenAiService,
    FingerprintService,
    FingerprintLimitGuard,
  ],
  exports: [RecipeService, RecipeChatService],
})
export class RecipeModule {}
