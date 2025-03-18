import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerService } from '../../../services/logger.service';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly validApiKeys: string[];
  private readonly logger: LoggerService;

  constructor(
    private readonly configService: ConfigService,
    logger: LoggerService,
  ) {
    this.logger = logger;
    this.logger.addContext('ApiKeyGuard');

    const apiKeysEnv = this.configService.get<string>('API_KEYS', '');
    this.validApiKeys = apiKeysEnv.split(',').map((key) => key.trim());

    if (!this.validApiKeys.length || this.validApiKeys[0] === '') {
      this.logger.warn(
        'No API keys configured. API key authentication may not work as expected.',
        ApiKeyGuard.name,
      );
    }
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const providedApiKey = request.headers['x-api-key'] as string;

    if (!this.validApiKeys.length) {
      this.logger.error('No API keys configured');
      throw new UnauthorizedException('API ключи не настроены на сервере');
    }

    if (!providedApiKey) {
      this.logger.warn('Запрос без API ключа');
      throw new UnauthorizedException('Требуется API ключ');
    }

    if (!this.validApiKeys.includes(providedApiKey)) {
      this.logger.warn('Предоставлен неверный API ключ');
      throw new UnauthorizedException('Неверный API ключ');
    }

    return true;
  }
}
