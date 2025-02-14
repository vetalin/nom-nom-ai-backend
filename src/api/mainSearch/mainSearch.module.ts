import { Module } from '@nestjs/common';
import { MainSearchController } from './mainSearch.controller';
import { MainSearchService } from './mainSearch.service';
import { Search } from './entities/search.entity';
import { createRepositoryProvider } from '@utils/createRepositoryProvider';
import { SearchRepositoryProvider } from '@constants/repositoriesProviders';
import { OpenAiService } from '@services/openai.service';

@Module({
  imports: [],
  providers: [
    createRepositoryProvider(Search, SearchRepositoryProvider),
    MainSearchService,
    OpenAiService,
  ],
  exports: [MainSearchService],
  controllers: [MainSearchController],
})
export class MainSearchModule {}
