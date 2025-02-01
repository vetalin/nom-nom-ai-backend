import { Request, Controller, Get, UseGuards } from '@nestjs/common';
import { UserService } from './user.service';
import { ClerkAuthGuard } from '../../guards/clerk-auth.guard';
import { FavoritesService } from '../favorites/favorites.service';

@Controller('user')
export class UserController {
  constructor(
    private userService: UserService,
    private favoritesService: FavoritesService,
  ) {}

  @UseGuards(ClerkAuthGuard)
  @Get('profile')
  async getProfile(@Request() req) {
    return req.user;
  }

  @UseGuards(ClerkAuthGuard)
  @Get('favorites')
  async getFavorites(@Request() req) {
    return this.favoritesService.getFavoritesByUser(req.user.userId);
  }
}
