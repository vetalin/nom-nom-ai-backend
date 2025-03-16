import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly logger = new Logger(ApiKeyGuard.name);
  private readonly apiKey: string;

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.get<string>('API_KEY');
    if (!this.apiKey) {
      this.logger.warn('API_KEY не настроен в переменных окружения');
    }
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const providedApiKey = request.headers['x-api-key'] as string;

    if (!this.apiKey) {
      this.logger.error('API_KEY не настроен в переменных окружения');
      throw new UnauthorizedException('API ключ не настроен на сервере');
    }

    if (!providedApiKey) {
      this.logger.warn('Запрос без API ключа');
      throw new UnauthorizedException('Требуется API ключ');
    }

    if (providedApiKey !== this.apiKey) {
      this.logger.warn('Предоставлен неверный API ключ');
      throw new UnauthorizedException('Неверный API ключ');
    }

    return true;
  }
}
