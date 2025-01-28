import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { Repository } from 'typeorm';
import { Search } from '../src/api/mainSearch/entities/search.entity';
import { DishEntity } from '../src/api/dish/dish.entity';
import { getRepositoryToken } from '@nestjs/typeorm';

describe('DishController (e2e)', () => {
  let app: INestApplication;
  let searchRepository: Repository<Search>;
  let dishRepository: Repository<DishEntity>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    searchRepository = moduleFixture.get(getRepositoryToken(Search));
    dishRepository = moduleFixture.get(getRepositoryToken(DishEntity));

    await app.init();
  });

  afterEach(async () => {
    await searchRepository.clear();
    await dishRepository.clear();
    await app.close();
  });

  describe('/dish/search-dish-tales (POST)', () => {
    beforeEach(async () => {
      const search = new Search(
        'тестовый запрос',
        'testovyy-zapros',
        true,
        'dishes',
      );
      await searchRepository.save(search);

      const dish = new DishEntity();
      dish.title = 'Тестовое блюдо';
      dish.ingredients = 'ингредиент1, ингредиент2';
      dish.calories = 100;
      dish.cookingTimeSeconds = 1800;
      dish.difficultyLevel = 1;
      dish.query = 'тестовый запрос';
      await dishRepository.save(dish);
    });

    it('should return dishes for valid search', () => {
      return request(app.getHttpServer())
        .post('/dish/search-dish-tales')
        .send({
          latinText: 'testovyy-zapros',
          rewriteResults: false,
          offset: 0,
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.dishes).toBeDefined();
          expect(res.body.dishes).toHaveLength(1);
          expect(res.body.dishes[0].title).toBe('Тестовое блюдо');
          expect(res.body.text).toBe('тестовый запрос');
        });
    });

    it('should return 400 for invalid search', () => {
      return request(app.getHttpServer())
        .post('/dish/search-dish-tales')
        .send({
          latinText: 'invalid-search',
          rewriteResults: false,
          offset: 0,
        })
        .expect(400);
    });
  });

  describe('/dish/stream-dish-tales (GET)', () => {
    beforeEach(async () => {
      const search = new Search(
        'тестовый запрос',
        'testovyy-zapros',
        true,
        'dishes',
      );
      await searchRepository.save(search);

      const dish = new DishEntity();
      dish.title = 'Тестовое блюдо';
      dish.ingredients = 'ингредиент1, ингредиент2';
      dish.calories = 100;
      dish.cookingTimeSeconds = 1800;
      dish.difficultyLevel = 1;
      dish.query = 'тестовый запрос';
      await dishRepository.save(dish);
    });

    it('should stream dishes for valid search', (done) => {
      request(app.getHttpServer())
        .get('/dish/stream-dish-tales')
        .query({
          latinText: 'testovyy-zapros',
          rewriteResults: false,
          offset: 0,
        })
        .set('Accept', 'text/event-stream')
        .expect(200)
        .expect('Content-Type', /text\/event-stream/)
        .then((response) => {
          expect(response.text).toContain('Тестовое блюдо');
          done();
        })
        .catch(done);
    });

    it('should return 400 for invalid search in stream', () => {
      return request(app.getHttpServer())
        .get('/dish/stream-dish-tales')
        .query({
          latinText: 'invalid-search',
          rewriteResults: false,
          offset: 0,
        })
        .set('Accept', 'text/event-stream')
        .expect(400);
    });
  });
});
