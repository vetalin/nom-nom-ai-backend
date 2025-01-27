import { Module } from '@nestjs/common';
import { MainSearchController } from './mainSearch.controller';
import { MainSearchService } from './mainSearch.service';
import { Search } from './entities/search.entity';
import { createRepositoryProvider } from 'src/utils/createRepositoryProvider';
import { SearchRepositoryProvider } from 'src/constants/repositoriesProviders';
import { ChatGptService } from 'src/services/chatgpt.service';

@Module({
  imports: [],
  providers: [
    createRepositoryProvider(Search, SearchRepositoryProvider),
    MainSearchService,
    ChatGptService,
  ],
  exports: [MainSearchService],
  controllers: [MainSearchController],
})
export class MainSearchModule {}
