import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Search } from './entities/search.entity';
import { SearchRepositoryProvider } from '@constants/repositoriesProviders';
import { MainSearchResult } from './types/mainSearch.type';
import { filterString } from '@app/utils/stringFilter';
import { OpenAiService } from '@services/openai.service';
import { ValidSearchTextDto } from './types/validSearchText.dto';

@Injectable()
export class MainSearchService {
  constructor(
    @Inject(SearchRepositoryProvider)
    private searchRepository: Repository<Search>,
    private openAiService: OpenAiService,
  ) {}

  async getSearchByUriText(uriText: string): Promise<Search> {
    const search = await this.searchRepository.findOneBy({ uriText });

    if (!search) {
      throw new BadRequestException('Search query not found or not validated');
    }

    return search;
  }

  async getSearchById(id: string): Promise<Search> {
    const search = await this.searchRepository.findOneBy({ id });

    if (!search) {
      throw new BadRequestException('Search query not found or not validated');
    }

    return search;
  }

  async mainSearch(searchText: string): Promise<MainSearchResult> {
    const existingSearch = await this.searchRepository.findOneBy({
      text: searchText,
    });

    if (existingSearch) {
      return {
        result: existingSearch.valid,
        reason: existingSearch.reason,
        uriText: existingSearch.uriText,
        view: existingSearch.view,
        search: existingSearch,
        id: existingSearch.id,
      };
    }

    const validationResult = await this.openAiService.createCompletion(
      this.getPrompt(searchText),
    );
    const isValid = JSON.parse(validationResult);

    const uriText = encodeURIComponent(filterString(searchText));
    if (isValid) {
      const search = new Search(searchText, uriText, true, 'dishes');
      await this.searchRepository.save(search);
      return { result: true, view: 'dishes', uriText, search, id: search.id };
    }

    const reason =
      'Попробуйте сформулировать запрос, указав конкретные ингредиенты или тип кухни, которые вас интересуют, чтобы помочь найти подходящие блюда.';

    const search = new Search(searchText, uriText, false, 'dishes', reason);
    await this.searchRepository.save(search);

    return {
      result: false,
      reason,
      search,
      id: search.id,
    };
  }

  private getPrompt(searchText: string): string {
    const booleanPrompt = this.openAiService.promptBoolean();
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

  async getAllValidUriTexts(): Promise<ValidSearchTextDto[]> {
    const searches = await this.searchRepository
      .createQueryBuilder('search')
      .select(['search.id', 'search.text', 'search.uriText'])
      .where('search.valid = :valid', { valid: true })
      .getMany();

    return searches.map(
      (search) =>
        new ValidSearchTextDto(search.id, search.text, search.uriText),
    );
  }
}
