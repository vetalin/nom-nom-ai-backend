import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

// Кастомный экстрактор для JWT, который проверяет как заголовки, так и query параметры
const fromAuthHeaderOrQueryParam = (paramName: string) => {
  return (request: Request): string | null => {
    // Сначала проверяем заголовок
    const authHeader = ExtractJwt.fromAuthHeaderAsBearerToken()(request);
    if (authHeader) {
      return authHeader;
    }

    // Затем проверяем query параметр
    const authQuery = request.query[paramName];
    if (authQuery && typeof authQuery === 'string') {
      return authQuery;
    }

    return null;
  };
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private configService: ConfigService) {
    super({
      jwtFromRequest: fromAuthHeaderOrQueryParam('authorization'),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET'),
    });
  }

  async validate(payload: any) {
    return { userId: payload.sub, email: payload.email };
  }
}
