import { Request, Controller, Get, UseGuards } from '@nestjs/common';
import { UserService } from './user.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FavoritesService } from '../favorites/favorites.service';

@Controller('user')
export class UserController {
  constructor(
    private userService: UserService,
    private favoritesService: FavoritesService,
  ) {}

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
