import { Module } from '@nestjs/common';
import { UserService } from './user.service';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import { UserEntity } from './user.entity';
import { UserRepositoryProvider } from '../../constants/repositoriesProviders';
import { UserController } from './user.controller';
import { FavoritesModule } from '../favorites/favorites.module';

@Module({
  controllers: [UserController],
  providers: [
    createRepositoryProvider(UserEntity, UserRepositoryProvider),
    UserService,
  ],
  exports: [UserService],
  imports: [FavoritesModule],
})
export class UserModule {}
