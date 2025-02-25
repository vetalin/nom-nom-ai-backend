import { Injectable, Scope } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../../api/user/user.service';

@Injectable({ scope: Scope.DEFAULT })
export class UserDecoratorService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
  ) {}

  /**
   * Извлекает ID пользователя из токена
   */
  getUserIdFromToken(token: string): string | null {
    try {
      const payload = this.jwtService.decode(token);
      return payload && payload.sub ? payload.sub : null;
    } catch (error) {
      console.error('Ошибка при извлечении ID пользователя из токена:', error);
      return null;
    }
  }

  /**
   * Получает полную информацию о пользователе по ID
   */
  async getUserById(userId: string) {
    try {
      return await this.userService.findById(userId);
    } catch (error) {
      console.error('Ошибка при получении пользователя по ID:', error);
      return null;
    }
  }

  /**
   * Извлекает базовую информацию о пользователе из токена
   */
  getBasicUserFromToken(token: string) {
    try {
      const payload = this.jwtService.decode(token);
      if (payload) {
        return {
          id: payload.sub,
          email: payload.email,
        };
      }
      return null;
    } catch (error) {
      console.error('Ошибка при извлечении пользователя из токена:', error);
      return null;
    }
  }
}
