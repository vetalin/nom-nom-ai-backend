import {
  CanActivate,
  ExecutionContext,
  Injectable,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FingerprintService, LimitType } from '../services/fingerprint.service';
import { FINGERPRINT_LIMIT_KEY } from '../decorators/check-fingerprint-limit.decorator';
import { UserRole } from '../api/user/user.entity';
import { AppContextService } from '../decorators/user/app-context.service';
import {
  FINGERPRINT_SOURCE_KEY,
  FingerprintSourceType,
} from '../decorators/fingerprint-source.decorator';
import { createHmac } from 'crypto';

@Injectable()
export class FingerprintLimitGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private fingerprintService: FingerprintService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const limitType = this.reflector.get<LimitType>(
      FINGERPRINT_LIMIT_KEY,
      context.getHandler(),
    );

    if (!limitType) {
      return true; // Если тип лимита не указан, пропускаем
    }

    // Получаем источник fingerprint (по умолчанию - заголовки)
    const source =
      this.reflector.get<FingerprintSourceType>(
        FINGERPRINT_SOURCE_KEY,
        context.getHandler(),
      ) || 'headers';

    const request = context.switchToHttp().getRequest();

    // Получаем пользователя с использованием логики декоратора @User
    let user = request.user;

    // Если user отсутствует, пробуем извлечь из токена
    // Проверяем сначала заголовок, затем query параметры
    const authHeader = request.headers.authorization;
    const authQuery =
      request.query.authorization || request.query['vk-authorization'];

    if (!user && (authHeader || authQuery)) {
      try {
        // Получаем токен из заголовка или query
        let token;

        if (authHeader) {
          const [type, headerToken] = authHeader.split(' ');
          if (type === 'Bearer' && headerToken) {
            token = headerToken;
          }
        } else if (authQuery) {
          // Для query параметра предполагаем, что это уже сам токен без префикса 'Bearer'
          token = authQuery;
        }

        if (token) {
          if (request.query['vk-authorization']) {
            const decodedToken = JSON.parse(
              Buffer.from(token, 'base64').toString(),
            );

            const urlWithParams = Object.entries(decodedToken)
              .filter(([key]) => key.startsWith('vk_'))
              .sort(([key1], [key2]) => key1.localeCompare(key2))
              .map(([key, value]) => `${key}=${value}`)
              .join('&');

            const encodedToken = createHmac(
              'sha256',
              process.env.VK_APP_SECRET_KEY,
            )
              .update(urlWithParams)
              .digest()
              .toString('base64')
              .replace(/\+/g, '-')
              .replace(/\//g, '_')
              .replace(/=$/, '');

            if (encodedToken === token) {
              return true;
            } else {
              throw new UnauthorizedException('Invalid VK token');
            }
          }

          // Получаем сервисы из статического хранилища
          const jwtService = AppContextService.getJwtService();
          const userService = AppContextService.getUserService();

          if (jwtService) {
            // Декодируем JWT токен
            const payload = jwtService.decode(token);

            if (payload && payload.sub && userService) {
              // Получаем полную информацию о пользователе
              user = await userService.findById(payload.sub);

              // Если не удалось получить пользователя, используем данные из payload
              if (!user) {
                user = {
                  id: payload.sub,
                  email: payload.email,
                };
              }
            } else if (payload) {
              // Если userService недоступен, используем базовые данные из токена
              user = {
                id: payload.sub,
                email: payload.email,
              };
            }
          }
        }
      } catch (error) {
        console.error('Ошибка при извлечении пользователя из токена:', error);
      }
    }

    if (user === 'vk') {
      return true;
    }

    // Если пользователь с премиум-подпиской, пропускаем без проверок
    if (user?.role === UserRole.PREMIUM) {
      return true;
    }

    // Определяем идентификатор для проверки лимитов
    let identifier: string;
    const isAuthenticated = !!user;

    if (isAuthenticated) {
      identifier = user.id;
    } else {
      // Получаем fingerprint из выбранного источника
      let fingerprint: string;

      if (source === 'headers') {
        fingerprint = request.headers['x-fingerprint'];
      } else if (source === 'params') {
        fingerprint = request.params.fingerprint;
      } else if (source === 'query') {
        fingerprint = request.query.fingerprint;
      }

      if (!fingerprint) {
        throw new HttpException(
          {
            message: `Fingerprint не предоставлен (источник: ${source})`,
            error: 'FINGERPRINT_REQUIRED',
          },
          HttpStatus.BAD_REQUEST,
        );
      }
      identifier = fingerprint;
    }

    // Проверяем лимиты
    const canProceed = await this.fingerprintService.trackUsage(
      identifier,
      limitType,
      isAuthenticated,
    );

    if (process.env.NODE_ENV !== 'production') {
      return true;
    }

    if (!canProceed) {
      const [resetTime, remaining] = await Promise.all([
        this.fingerprintService.getLimitResetTime(
          identifier,
          limitType,
          isAuthenticated,
        ),
        this.fingerprintService.getRemainingUsage(
          identifier,
          limitType,
          isAuthenticated,
        ),
      ]);

      throw new HttpException(
        {
          message: 'Превышен лимит запросов',
          error: 'LIMIT_EXCEEDED',
          limitType,
          resetTime,
          remaining,
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    return true;
  }
}
