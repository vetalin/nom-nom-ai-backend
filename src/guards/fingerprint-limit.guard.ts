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
    const fingerprint = request.headers['fingerprint'];

    if (!fingerprint) {
      throw new HttpException(
        {
          message: 'Fingerprint не предоставлен',
          error: 'FINGERPRINT_REQUIRED',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    // Проверяем лимиты
    const canProceed = await this.fingerprintService.trackUsage(
      fingerprint,
      limitType,
    );

    if (!canProceed) {
      const resetTime = await this.fingerprintService.getLimitResetTime(
        fingerprint,
        limitType,
      );
      const remaining = await this.fingerprintService.getRemainingUsage(
        fingerprint,
        limitType,
      );

      throw new HttpException(
        {
          message: 'Превышен лимит запросов',
          error: 'LIMIT_EXCEEDED',
          limitType,
          resetTime,
          remaining,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
