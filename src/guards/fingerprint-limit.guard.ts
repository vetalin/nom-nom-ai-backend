import {
  CanActivate,
  ExecutionContext,
  Injectable,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FingerprintService, LimitType } from '../services/fingerprint.service';
import { FINGERPRINT_LIMIT_KEY } from '../decorators/check-fingerprint-limit.decorator';
import { UserRole } from '../api/user/user.entity';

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

    const request = context.switchToHttp().getRequest();
    const user = request.user;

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
      const fingerprint = request.headers['x-fingerprint'];
      if (!fingerprint) {
        throw new HttpException(
          {
            message: 'Fingerprint не предоставлен',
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
