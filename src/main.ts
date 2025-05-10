import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { HighlightInterceptor, H } from '@highlight-run/nest';
import { LoggerService } from './services/logger.service';
import { HttpAdapterHost } from '@nestjs/core';
import { AllExceptionsFilter } from './filters/all-exceptions.filter';

async function bootstrap() {
  const env = {
    projectID: 'jd40qqxg',
    serviceName: 'NomNomAiBackend',
    serviceVersion: '1.0.0',
    environment: process.env.NODE_ENV,
  };

  H.init(env);

  // Создаем приложение с нашим логгером
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true, // Буферизуем логи до инициализации логгера
    cors: {
      origin:
        process.env.NODE_ENV === 'production'
          ? [
              'https://nom-nom-ai.ru',
              'https://meal-muse.tech',
              'https://vk.com',
              'https://m.vk.com',
            ]
          : '*',
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
      credentials: true,
    },
  });

  // Получаем экземпляр LoggerService
  const logger = app.get(LoggerService);

  // Устанавливаем логгер глобально для приложения
  app.useLogger(logger);

  // Добавляем глобальный фильтр для перехвата исключений
  const httpAdapterHost = app.get(HttpAdapterHost);
  app.useGlobalFilters(new AllExceptionsFilter(httpAdapterHost, logger));

  app.useGlobalInterceptors(new HighlightInterceptor(env));

  await app.listen(3000);

  logger.log(`Приложение запущено на порту 3000`, 'Bootstrap');
}

bootstrap();
