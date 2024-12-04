import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { ChatGptService } from '../services/chatgpt.service';
import { WishModule } from '../api/generate/wish/wish.module';
import { ConfigModule } from '@nestjs/config';

describe('PuzzleController (e2e)', () => {
  let app: INestApplication;

  const validationErrorObject = {
    statusCode: 400,
    message: 'Validation failed',
    error: 'Bad Request',
  };

  const makeJsonResponse = (text: string) => {
    return {
      text,
    };
  };

  beforeAll(async () => {
    const chatGptServiceMock = {
      createCompletion: jest.fn().mockResolvedValue('Happy birthday, John!'),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [WishModule, ConfigModule.forRoot()],
    })
      .overrideProvider(ChatGptService)
      .useValue(chatGptServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('positive /generate/wish (POST)', () => {
    return request(app.getHttpServer())
      .post('/generate/wish')
      .send({ name: 'John Snow', occasion: 'anyday' })
      .expect(201)
      .expect(makeJsonResponse('Happy birthday, John!'));
  });

  it('negative /generate/wish (POST), name missed', () => {
    return request(app.getHttpServer())
      .post('/generate/wish')
      .send({ occasion: 'birthday' })
      .expect(400)
      .expect(validationErrorObject);
  });

  it('positive /generate/wish (POST), occasion missed', () => {
    return request(app.getHttpServer())
      .post('/generate/wish')
      .send({ name: 'John' })
      .expect(201)
      .expect(makeJsonResponse('Happy birthday, John!'));
  });

  it('negative /generate/wish (POST), name and occasion missed', () => {
    return request(app.getHttpServer())
      .post('/generate/wish')
      .send({})
      .expect(400)
      .expect(validationErrorObject);
  });

  it('negative /generate/wish (POST), name is too long (more than 31 characters)', () => {
    return request(app.getHttpServer())
      .post('/generate/wish')
      .send({ name: 'John'.repeat(8), occasion: 'birthday' })
      .expect(400)
      .expect(validationErrorObject);
  });

  it('negative /generate/wish (POST), name contains invalid characters', () => {
    return request(app.getHttpServer())
      .post('/generate/wish')
      .send({ name: 'John1', occasion: 'birthday' })
      .expect(400)
      .expect(validationErrorObject);
  });

  it('negative /generate/wish (GET)', () => {
    return request(app.getHttpServer()).get('/generate/wish').expect(404);
  });

  it('positive /generate/wish (POST), name is cyrillic', () => {
    return request(app.getHttpServer())
      .post('/generate/wish')
      .send({ name: 'Иван', occasion: 'birthday' })
      .expect(201)
      .expect(makeJsonResponse('Happy birthday, John!'));
  });

  it('positive /generate/wish (POST), occasion is cyrillic', () => {
    return request(app.getHttpServer())
      .post('/generate/wish')
      .send({ name: 'John', occasion: 'День рождения' })
      .expect(201)
      .expect(makeJsonResponse('Happy birthday, John!'));
  });
});
