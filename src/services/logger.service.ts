import {
  Injectable,
  LoggerService as NestLoggerService,
  Logger,
} from '@nestjs/common';
import * as winston from 'winston';
// Используем require вместо import для winston-loki
// eslint-disable-next-line @typescript-eslint/no-var-requires
const LokiTransport = require('winston-loki');
import { ConfigService } from '@nestjs/config';

@Injectable()
export class LoggerService implements NestLoggerService {
  private winstonLogger: winston.Logger;
  private nestLogger: Logger;

  constructor(private configService: ConfigService) {
    const nodeEnv = this.configService.get<string>('NODE_ENV', 'development');
    const appName = this.configService.get<string>(
      'APP_NAME',
      'nom-nom-ai-backend',
    );

    // Создаем стандартный логгер NestJS
    this.nestLogger = new Logger();

    // Создаем Winston логгер для отправки в Loki
    const transports: winston.transport[] = [];

    // Добавляем транспорт Loki для отправки логов в Grafana Loki
    const lokiHost = this.configService.get<string>(
      'LOKI_HOST',
      'http://loki:3100',
    );

    if (lokiHost) {
      transports.push(
        new LokiTransport({
          host: lokiHost,
          labels: {
            app: appName,
            environment: nodeEnv,
          },
          json: true,
          format: winston.format.json(),
          replaceTimestamp: true,
          onConnectionError: (err) => console.error(err),
        }),
      );
    }

    // Создаем логгер с настроенными транспортами
    this.winstonLogger = winston.createLogger({
      level: nodeEnv === 'production' ? 'info' : 'debug',
      defaultMeta: {
        service: appName,
        environment: nodeEnv,
      },
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
      ),
      transports,
    });
  }

  addContext(context: string) {
    this.winstonLogger.defaultMeta = {
      ...this.winstonLogger.defaultMeta,
      context,
    };
  }

  private formatMessage(message: any): string {
    if (typeof message === 'object' && message !== null) {
      try {
        return JSON.stringify(message);
      } catch (e) {
        return `[Объект не может быть преобразован в JSON]: ${message}`;
      }
    }
    return message;
  }

  log(message: any, context?: string, meta?: Record<string, any>) {
    const formattedMessage = this.formatMessage(message);

    // Используем встроенный Logger напрямую, чтобы избежать рекурсии
    console.log(`[INFO] ${context ? `[${context}] ` : ''}${formattedMessage}`);

    // Дублируем лог в Loki
    this.winstonLogger.info(formattedMessage, { context, ...(meta || {}) });
  }

  error(message: any, trace?: string | Record<string, any>, context?: string) {
    const formattedMessage = this.formatMessage(message);
    let traceStr: string | undefined;
    let metaData: Record<string, any> = {};

    if (typeof trace === 'object' && trace !== null) {
      metaData = trace;
      traceStr = undefined;
    } else {
      traceStr = trace as string;
    }

    // Используем встроенный Logger напрямую, чтобы избежать рекурсии
    console.error(
      `[ERROR] ${context ? `[${context}] ` : ''}${formattedMessage}${
        traceStr ? `\n${traceStr}` : ''
      }`,
    );

    // Дублируем лог в Loki
    this.winstonLogger.error(formattedMessage, {
      context,
      trace: traceStr,
      ...metaData,
    });
  }

  warn(message: any, context?: string, meta?: Record<string, any>) {
    const formattedMessage = this.formatMessage(message);

    // Используем встроенный Logger напрямую, чтобы избежать рекурсии
    console.warn(`[WARN] ${context ? `[${context}] ` : ''}${formattedMessage}`);

    // Дублируем лог в Loki
    this.winstonLogger.warn(formattedMessage, { context, ...(meta || {}) });
  }

  debug(message: any, context?: string, meta?: Record<string, any>) {
    const formattedMessage = this.formatMessage(message);

    // Используем встроенный Logger напрямую, чтобы избежать рекурсии
    console.debug(
      `[DEBUG] ${context ? `[${context}] ` : ''}${formattedMessage}`,
    );

    // Дублируем лог в Loki
    this.winstonLogger.debug(formattedMessage, { context, ...(meta || {}) });
  }

  verbose(message: any, context?: string, meta?: Record<string, any>) {
    const formattedMessage = this.formatMessage(message);

    // Используем встроенный Logger напрямую, чтобы избежать рекурсии
    console.log(
      `[VERBOSE] ${context ? `[${context}] ` : ''}${formattedMessage}`,
    );

    // Дублируем лог в Loki
    this.winstonLogger.verbose(formattedMessage, { context, ...(meta || {}) });
  }
}
