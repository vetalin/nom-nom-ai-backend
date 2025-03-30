import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Search } from '../mainSearch/entities/search.entity';
import { DishEntity } from '../dish/dish.entity';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SitemapService {
  private readonly domain: string;

  constructor(
    @InjectRepository(Search)
    private readonly searchRepository: Repository<Search>,
    @InjectRepository(DishEntity)
    private readonly dishRepository: Repository<DishEntity>,
    private readonly configService: ConfigService,
  ) {
    this.domain =
      this.configService.get<string>('DOMAIN') || 'https://nom-nom-ai.ru';
  }

  async generateSitemap(): Promise<string> {
    const searches = await this.searchRepository.find({
      where: { valid: true },
    });
    const dishes = await this.dishRepository.find();

    const staticUrls = [
      this.domain,
      `${this.domain}/sign-in`,
      `${this.domain}/profile`,
      `${this.domain}/contacts`,
      `${this.domain}/privacy-policy`,
      `${this.domain}/terms-of-service`,
      `${this.domain}/public-offer`,
    ];

    const searchUrls = searches.map(
      (search) => `${this.domain}/dishes/${search.id}`,
    );

    const dishUrls = dishes.map((dish) => `${this.domain}/recipe/${dish.id}`);

    const allUrls = [...staticUrls, ...searchUrls, ...dishUrls];

    const urlElements = allUrls
      .map(
        (url) => `
      <url>
        <loc>${url}</loc>
        <changefreq>daily</changefreq>
        <priority>0.8</priority>
      </url>
    `,
      )
      .join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
      <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
        ${urlElements}
      </urlset>`;
  }
}
