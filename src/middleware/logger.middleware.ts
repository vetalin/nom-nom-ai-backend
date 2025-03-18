import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { LoggerService } from '../services/logger.service';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: LoggerService) {}

  use(req: Request, res: Response, next: NextFunction) {
    const { ip, method, originalUrl } = req;
    const userAgent = req.get('user-agent') || '';

    // Запоминаем время начала обработки запроса
    const startTime = Date.now();

    // Логируем запрос
    this.logger.log(
      `[HTTP] ${method} ${originalUrl} - ${ip} - ${userAgent}`,
      'HttpRequest',
    );

    // При завершении запроса
    res.on('finish', () => {
      const { statusCode } = res;
      const contentLength = res.get('content-length') || 0;
      const processingTime = Date.now() - startTime;

      // Логируем ответ
      const message = `[HTTP] ${method} ${originalUrl} - ${statusCode} - ${contentLength} - ${processingTime}ms`;

      if (statusCode >= 500) {
        this.logger.error(message, undefined, 'HttpResponse');
      } else if (statusCode >= 400) {
        this.logger.warn(message, 'HttpResponse');
      } else {
        this.logger.log(message, 'HttpResponse');
      }
    });

    next();
  }
}
