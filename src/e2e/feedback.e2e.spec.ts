import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { FeedbackModule } from '../api/feedback/feedback.module';
import { ConfigModule } from '@nestjs/config';
import { TelegramService } from '../services/telegram.service';

describe('FeedbackModule (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const telegramServiceMock = {
      createMessage: jest.fn(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [FeedbackModule, ConfigModule.forRoot()],
    })
      .overrideProvider(TelegramService)
      .useValue(telegramServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/feedback (POST)', async () => {
    const response = await request(app.getHttpServer())
      .post('/feedback')
      .send({ message: 'Test feedback message' })
      .expect(201);

    expect(response.body).toBeDefined();
  });

  afterAll(async () => {
    await app.close();
  });
});
