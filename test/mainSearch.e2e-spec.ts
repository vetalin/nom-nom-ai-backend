import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { Repository } from 'typeorm';
import { Search } from '../src/api/mainSearch/entities/search.entity';
import { getRepositoryToken } from '@nestjs/typeorm';

describe('MainSearchController (e2e)', () => {
  let app: INestApplication;
  let searchRepository: Repository<Search>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    searchRepository = moduleFixture.get(getRepositoryToken(Search));

    await app.init();
  });

  afterEach(async () => {
    await searchRepository.clear();
    await app.close();
  });

  describe('/main-search (POST)', () => {
    beforeEach(async () => {
      const search = new Search(
        'существующий запрос',
        'suschestvuyuschiy-zapros',
        true,
        'dishes',
      );
      await searchRepository.save(search);
    });

    it('should return existing search result', () => {
      return request(app.getHttpServer())
        .post('/main-search')
        .send({
          searchText: 'существующий запрос',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.result).toBe(true);
          expect(res.body.latinText).toBe('suschestvuyuschiy-zapros');
        });
    });

    it('should create new search for valid query', () => {
      return request(app.getHttpServer())
        .post('/main-search')
        .send({
          searchText: 'приготовить пасту с грибами',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.result).toBeDefined();
          expect(res.body.latinText).toBeDefined();
        });
    });

    it('should handle invalid search query', () => {
      return request(app.getHttpServer())
        .post('/main-search')
        .send({
          searchText: 'как починить машину',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.result).toBe(false);
          expect(res.body.reason).toBeDefined();
        });
    });

    it('should handle invalid search query with special characters', () => {
      return request(app.getHttpServer())
        .post('/main-search')
        .send({
          searchText: ',,,',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.result).toBe(false);
          expect(res.body.reason).toBeDefined();
        });
    });

    it('should handle invalid search query with repeated characters', () => {
      return request(app.getHttpServer())
        .post('/main-search')
        .send({
          searchText: 'ььь',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.result).toBe(false);
          expect(res.body.reason).toBeDefined();
        });
    });

    it('should handle valid detailed recipe request with preferences', () => {
      return request(app.getHttpServer())
        .post('/main-search')
        .send({
          searchText:
            'Простое и вкусное блюдо из курицы, картошки и сыра. Желательно ужин, готовится не дольше 40 минут. Без грибов. Можно с острым соусом.',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.result).toBe(true);
          expect(res.body.latinText).toBeDefined();
          expect(res.body.view).toBe('dishes');
        });
    });

    it('should handle valid traditional recipe request with story', () => {
      const longSearchQuery =
        'Ищу традиционный рецепт блюда, которое передается из поколения в поколение. ' +
        'Оно должно быть простым, но с богатым вкусом, приготовленным из доступных ингредиентов, ' +
        'которые можно найти на любой кухне. Представьте, что моя бабушка когда-то готовила его для всей семьи, ' +
        'наполняя дом уютным ароматом.';

      return request(app.getHttpServer())
        .post('/main-search')
        .send({
          searchText: longSearchQuery,
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.result).toBe(true);
          expect(res.body.latinText).toBeDefined();
          expect(res.body.view).toBe('dishes');
        });
    });
  });

  describe('/main-search/validate/:latinText (GET)', () => {
    beforeEach(async () => {
      const search = new Search(
        'тестовый запрос',
        'testovyy-zapros',
        true,
        'dishes',
      );
      await searchRepository.save(search);
    });

    it('should return search for valid latin text', () => {
      return request(app.getHttpServer())
        .get('/main-search/validate/testovyy-zapros')
        .expect(200)
        .expect((res) => {
          expect(res.body.valid).toBe(true);
          expect(res.body.text).toBe('тестовый запрос');
        });
    });

    it('should return 400 for invalid latin text', () => {
      return request(app.getHttpServer())
        .get('/main-search/validate/invalid-text')
        .expect(400);
    });
  });
});
