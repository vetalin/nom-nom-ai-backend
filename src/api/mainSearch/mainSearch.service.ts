import { Inject, Injectable } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { Repository } from 'typeorm';
import { Search } from './entities/search.entity';
import { SearchRepositoryProvider } from 'src/constants/repositoriesProviders';
import { MainSearchResult } from './types/mainSearch.type';

@Injectable()
export class MainSearchService {
  constructor(
    private chatGptService: ChatGptService,
    @Inject(SearchRepositoryProvider)
    private searchRepository: Repository<Search>,
  ) {}

  async mainSearch(searchText: string): Promise<MainSearchResult> {
    const existingSearch = await this.searchRepository.findOne({
      where: { text: searchText },
    });

    if (existingSearch) {
      return {
        result: existingSearch.valid,
        reason: existingSearch.reason,
      };
    }

    const validationResult = await this.chatGptService.createCompletion(
      this.getPrompt(searchText),
    );

    const isValid = JSON.parse(validationResult);

    if (isValid) {
      const search = new Search(searchText, true, 'dishes');
      await this.searchRepository.save(search);
      return { result: true, view: 'dishes' };
    }

    // const reason = await this.chatGptService.createCompletion(
    //   this.getReasonPrompt(searchText),
    // );

    const reason =
      'Попробуйте сформулировать запрос, указав конкретные ингредиенты или тип кухни, которые вас интересуют, чтобы помочь найти подходящие блюда.';

    const search = new Search(searchText, false, 'dishes', reason);
    await this.searchRepository.save(search);

    return {
      result: false,
      reason,
    };
  }

  private getReasonPrompt(searchText: string): string {
    const markdownPrompt = this.chatGptService.promptMarkdown();
    return `
    ${markdownPrompt}
    Пользователь отправил следующий запрос: "${searchText}"
    
    Этот запрос не связан с поиском блюд или рецептов.
    Предложи пользователю, как лучше сформулировать запрос, чтобы найти интересующие его блюда.
    Суть предложения должна быть в том, чтобы пользователь указал свои предпочтения, чтобы можно было найти подходящие блюда
    Ответ должен быть кратким, в одно предложение.
    `;
  }

  private getPrompt(searchText: string): string {
    const booleanPrompt = this.chatGptService.promptBoolean();
    return `
    ${booleanPrompt}
    Проверь, является ли следующий текст валидным запросом для поиска блюда.
    Если текст содержит описание еды, ингредиентов или кулинарных предпочтений - это валидный запрос.
    Если текст связан с тем что пользователь хочет чтобы ему приготовили блюдо - это валидный запрос.
    Если текст связан с ингридиентами - это валидный запрос.
    Если текст связан с предпочтениями, временем приготовления, способом приготовления, количеством калорий - это валидный запрос.
    Если в тексте явно нет ничего связанного с едой, приготовлением, пищей, рецептами или около того - это невалидный запрос.

    Текст: ${searchText}
    `;
  }
}
