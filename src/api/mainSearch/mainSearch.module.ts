import { Module } from '@nestjs/common';
import { MainSearchController } from './mainSearch.controller';
import { MainSearchService } from './mainSearch.service';
import { ChatGptService } from '../../services/chatgpt.service';

@Module({
  imports: [],
  providers: [MainSearchService, ChatGptService],
  controllers: [MainSearchController],
})
export class MainSearchModule {}
