import {
  Request,
  Controller,
  Get,
  UseGuards,
  Delete,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { UserService } from './user.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FavoritesService } from '../favorites/favorites.service';
import { FingerprintService } from '@app/services/fingerprint.service';
import { Fingerprint } from '@app/decorators/fingerprint.decorator';
import { User } from '@app/decorators/user/user.decorator';
import { UserRole } from './user.entity';

@Controller('user')
export class UserController {
  constructor(
    private userService: UserService,
    private favoritesService: FavoritesService,
    private fingerprintService: FingerprintService,
  ) {}

  @Get('user_info')
  async getUserInfo(@User() user, @Fingerprint() fingerprint: string) {
    if (user === 'vk') {
      return {
        user: null,
        isPremium: false,
        isAuthenticated: true,
        limits: null,
      };
    }

    const isAuthenticated = !!user;
    const isPremium = user?.role === UserRole.PREMIUM;

    // Базовая информация о пользователе
    const userInfo = isAuthenticated
      ? {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
        }
      : null;

    // Для премиум-пользователей возвращаем безлимитный доступ
    if (isPremium) {
      return {
        user: userInfo,
        isPremium: true,
        isAuthenticated,
        limits: null,
      };
    }

    // Используем ID пользователя для авторизованных пользователей
    const identifier = isAuthenticated ? user.id : fingerprint;

    const limits = await this.fingerprintService.getAllLimits(
      identifier,
      isAuthenticated,
    );

    return {
      user: userInfo,
      isPremium: false,
      isAuthenticated,
      limits,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  async getProfile(@User() user) {
    return user;
  }

  @UseGuards(JwtAuthGuard)
  @Get('favorites')
  async getFavorites(@User('id') userId: string) {
    return this.favoritesService.getFavoritesByUser(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @HttpCode(HttpStatus.OK)
  async deleteAccount(@User('id') userId: string) {
    // Удаляем аккаунт пользователя
    // Поскольку используется декоратор @User('id'), пользователь уже аутентифицирован
    // и мы получаем ID непосредственно из JWT токена
    await this.userService.deleteUser(userId);
    return {
      result: true,
    };
  }
}
