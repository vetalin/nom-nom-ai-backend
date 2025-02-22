import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SitemapController } from './sitemap.controller';
import { SitemapService } from './sitemap.service';
import { Search } from '../mainSearch/entities/search.entity';
import { DishEntity } from '../dish/dish.entity';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [TypeOrmModule.forFeature([Search, DishEntity]), ConfigModule],
  controllers: [SitemapController],
  providers: [SitemapService],
})
export class SitemapModule {}
