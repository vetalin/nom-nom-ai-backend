import {
  Request,
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { UserService } from './user.service';
import { RegisterRequestDto } from './types/RegisterRequest.dto';
import { RegisterResponseDto } from './types/RegisterResponse.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FavoritesService } from '../favorites/favorites.service';

@Controller('user')
export class UserController {
  constructor(
    private userService: UserService,
    private favoritesService: FavoritesService,
  ) {}

  @Post('register')
  async register(@Body(new ValidationPipe()) body: RegisterRequestDto) {
    const user = await this.userService.register(body);
    const registerResponseDto = new RegisterResponseDto();
    registerResponseDto.userId = user.id;
    return registerResponseDto;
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
