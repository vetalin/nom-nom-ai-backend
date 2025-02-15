import { Request, Controller, Get, UseGuards, Headers } from '@nestjs/common';
import { UserService } from './user.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FavoritesService } from '../favorites/favorites.service';
import { FingerprintService } from '@app/services/fingerprint.service';
import { Fingerprint } from '@app/decorators/fingerprint.decorator';
import { UserRole } from './user.entity';

@Controller('user')
export class UserController {
  constructor(
    private userService: UserService,
    private favoritesService: FavoritesService,
    private fingerprintService: FingerprintService,
  ) {}

  @Get('user_info')
  async getUserInfo(@Fingerprint() fingerprint: string, @Request() req) {
    const isAuthenticated = !!req.user;
    const isPremium = req.user?.role === UserRole.PREMIUM;

    // Базовая информация о пользователе
    const userInfo = isAuthenticated
      ? {
          id: req.user.id,
          email: req.user.email,
          username: req.user.username,
          role: req.user.role,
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
    const identifier = isAuthenticated ? req.user.id : fingerprint;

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
  async getProfile(@Request() req) {
    return req.user;
  }

  @UseGuards(JwtAuthGuard)
  @Get('favorites')
  async getFavorites(@Request() req) {
    return this.favoritesService.getFavoritesByUser(req.user.userId);
  }
}
