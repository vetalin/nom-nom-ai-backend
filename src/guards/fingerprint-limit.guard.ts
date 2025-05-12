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
import { checkToken } from '@app/decorators/user/vk-token';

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
      return true; // If limit type is not specified, allow
    }

    // Get fingerprint source (default - headers)
    const source =
      this.reflector.get<FingerprintSourceType>(
        FINGERPRINT_SOURCE_KEY,
        context.getHandler(),
      ) || 'headers';

    const request = context.switchToHttp().getRequest();

    if (source === 'query' && request.query.vk_authorization) {
      const token = request.query.vk_authorization;
      if (checkToken(token)) {
        return true;
      } else {
        throw new UnauthorizedException('Invalid VK token');
      }
    }

    // Get user using @User decorator logic
    let user = request.user;

    // If user is missing, try to extract from token
    // First check header, then query params
    const authHeader = request.headers.authorization;
    const authQuery =
      request.query.authorization || request.query.vk_authorization;

    if (!user && (authHeader || authQuery)) {
      try {
        // Get token from header or query
        let token;

        if (authHeader) {
          const [type, headerToken] = authHeader.split(' ');
          if (type === 'Bearer' && headerToken) {
            token = headerToken;
          }

          if (type === 'VK' && headerToken) {
            if (checkToken(headerToken)) {
              return true;
            }
          }
        } else if (authQuery) {
          // For query parameter, we assume it's the token itself without 'Bearer' prefix
          token = authQuery;
        }

        if (token) {
          // Get services from static storage
          const jwtService = AppContextService.getJwtService();
          const userService = AppContextService.getUserService();

          if (jwtService) {
            // Decode JWT token
            const payload = jwtService.decode(token);

            if (payload && payload.sub && userService) {
              // Get full user information
              user = await userService.findById(payload.sub);

              // If user couldn't be retrieved, use data from payload
              if (!user) {
                user = {
                  id: payload.sub,
                  email: payload.email,
                };
              }
            } else if (payload) {
              // If userService is unavailable, use basic data from token
              user = {
                id: payload.sub,
                email: payload.email,
              };
            }
          }
        }
      } catch (error) {
        console.error('Error extracting user from token:', error);
      }
    }

    if (user === 'vk') {
      return true;
    }

    // If user has a premium subscription, skip checks
    if (user?.role === UserRole.PREMIUM) {
      return true;
    }

    // Determine identifier for limit checks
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
            message: `Fingerprint not provided (source: ${source})`,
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
          message: 'Request limit exceeded',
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
