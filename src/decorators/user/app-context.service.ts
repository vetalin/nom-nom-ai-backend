import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../../api/user/user.service';

/**
 * Сервис для хранения глобальных ссылок на другие сервисы
 * для использования в декораторах и других местах, где нет доступа к DI
 */
@Injectable()
export class AppContextService {
  private static jwtService: JwtService;
  private static userService: UserService;

  constructor(
    private readonly jwtServiceInstance: JwtService,
    private readonly userServiceInstance: UserService,
  ) {
    // Сохраняем инстансы в статические поля при создании сервиса
    AppContextService.jwtService = jwtServiceInstance;
    AppContextService.userService = userServiceInstance;
  }

  /**
   * Получить сервис JWT
   */
  static getJwtService(): JwtService | null {
    return AppContextService.jwtService;
  }

  /**
   * Получить сервис пользователя
   */
  static getUserService(): UserService | null {
    return AppContextService.userService;
  }
}
