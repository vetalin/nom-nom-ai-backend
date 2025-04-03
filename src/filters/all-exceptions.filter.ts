import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { LoggerService } from '../services/logger.service';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly logger: LoggerService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    // Получаем HTTP adapter из контекста
    const { httpAdapter } = this.httpAdapterHost;

    const ctx = host.switchToHttp();
    const request = ctx.getRequest();

    // Определяем статус код и ответ
    const httpStatus =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    interface CustomError {
      response?: {
        key?: string;
        message?: string;
      };
    }

    const customError = exception as CustomError;

    const responseBody = {
      statusCode: httpStatus,
      timestamp: new Date().toISOString(),
      path: request.url,
      key: customError?.response?.key,
      message: customError?.response?.message,
    };

    // Логируем исключение
    this.logger.error(
      `Exception occurred: ${
        exception instanceof Error ? exception.message : 'Unknown error'
      }`,
      exception instanceof Error ? exception.stack : undefined,
      'AllExceptionsFilter',
    );

    // Отправляем ответ клиенту
    httpAdapter.reply(ctx.getResponse(), responseBody, httpStatus);
  }
}
