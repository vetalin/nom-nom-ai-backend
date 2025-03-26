import { Module } from '@nestjs/common';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from './user.entity';
import { createRepositoryProvider } from '../../utils/createRepositoryProvider';
import { UserRepositoryProvider } from '../../constants/repositoriesProviders';
import { FavoritesModule } from '../favorites/favorites.module';
import { FingerprintService } from '@app/services/fingerprint.service';
import { LoggerService } from '@app/services/logger.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity]), FavoritesModule],
  controllers: [UserController],
  providers: [
    UserService,
    createRepositoryProvider(UserEntity, UserRepositoryProvider),
    FingerprintService,
    LoggerService,
  ],
  exports: [UserService],
})
export class UserModule {}
