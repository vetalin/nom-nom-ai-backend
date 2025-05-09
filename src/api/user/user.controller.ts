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

    // Basic user information
    const userInfo = isAuthenticated
      ? {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
        }
      : null;

    // For premium users, return unlimited access
    if (isPremium) {
      return {
        user: userInfo,
        isPremium: true,
        isAuthenticated,
        limits: null,
      };
    }

    // Use user ID for authenticated users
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
    // Delete user account
    // Since we use the @User('id') decorator, the user is already authenticated
    // and we get the ID directly from the JWT token
    await this.userService.deleteUser(userId);
    return {
      result: true,
    };
  }
}
