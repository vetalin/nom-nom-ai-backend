import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { HighlightInterceptor, H } from '@highlight-run/nest';

async function bootstrap() {
  const env = {
    projectID: 'jd40qqxg',
    serviceName: 'NomNomAiBackend',
    serviceVersion: '1.0.0',
    environment: process.env.NODE_ENV,
  };

  H.init(env);
  const app = await NestFactory.create(AppModule, {
    cors: {
      origin: '*',
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
      credentials: true,
    },
  });
  app.useGlobalInterceptors(new HighlightInterceptor(env));
  await app.listen(3000);
}

bootstrap();
