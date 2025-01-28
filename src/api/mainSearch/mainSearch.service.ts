import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { Repository } from 'typeorm';
import { Search } from './entities/search.entity';
import { SearchRepositoryProvider } from '../../constants/repositoriesProviders';
import { MainSearchResult } from './types/mainSearch.type';
import { transliterateText } from '../../utils/transliterate';

@Injectable()
export class MainSearchService {
  constructor(
    private chatGptService: ChatGptService,
    @Inject(SearchRepositoryProvider)
    private searchRepository: Repository<Search>,
  ) {}

  async getSearchByLatinText(latinText: string): Promise<Search> {
    const search = await this.searchRepository.findOne({
      where: { latinText },
    });

    if (!search) {
      throw new BadRequestException('Search query not found or not validated');
    }

    return search;
  }

  async mainSearch(searchText: string): Promise<MainSearchResult> {
    const existingSearch = await this.searchRepository.findOne({
      where: { text: searchText },
    });

    if (existingSearch) {
      return {
        result: existingSearch.valid,
        reason: existingSearch.reason,
        latinText: existingSearch.latinText,
      };
    }

    const validationResult = await this.chatGptService.createCompletion(
      this.getPrompt(searchText),
    );

    const isValid = JSON.parse(validationResult);
    const latinText = transliterateText(searchText);

    if (isValid) {
      const search = new Search(searchText, latinText, true, 'dishes');
      await this.searchRepository.save(search);
      return { result: true, view: 'dishes', latinText };
    }

    const reason =
      'Попробуйте сформулировать запрос, указав конкретные ингредиенты или тип кухни, которые вас интересуют, чтобы помочь найти подходящие блюда.';

    const search = new Search(searchText, latinText, false, 'dishes', reason);
    await this.searchRepository.save(search);

    return {
      result: false,
      reason,
      latinText,
    };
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
