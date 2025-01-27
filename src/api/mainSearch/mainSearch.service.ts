import { BadRequestException, Inject, Injectable } from '@nestjs/common';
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

  private transliterate(text: string): string {
    const ru = {
      а: 'a',
      б: 'b',
      в: 'v',
      г: 'g',
      д: 'd',
      е: 'e',
      ё: 'e',
      ж: 'zh',
      з: 'z',
      и: 'i',
      й: 'y',
      к: 'k',
      л: 'l',
      м: 'm',
      н: 'n',
      о: 'o',
      п: 'p',
      р: 'r',
      с: 's',
      т: 't',
      у: 'u',
      ф: 'f',
      х: 'h',
      ц: 'c',
      ч: 'ch',
      ш: 'sh',
      щ: 'sch',
      ь: '',
      ы: 'y',
      ъ: '',
      э: 'e',
      ю: 'yu',
      я: 'ya',
      ' ': '-',
      ',': '',
      '.': '',
      '!': '',
      '?': '',
      '"': '',
      "'": '',
      ':': '',
      ';': '',
      '(': '',
      ')': '',
      '[': '',
      ']': '',
      '{': '',
      '}': '',
    };
    return text
      .toLowerCase()
      .split('')
      .map((char) => ru[char] || char)
      .join('');
  }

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
    const latinText = this.transliterate(searchText);

    if (isValid) {
      const search = new Search(searchText, latinText, true, 'dishes');
      await this.searchRepository.save(search);
      return { result: true, view: 'dishes', latinText };
    }

    // const reason = await this.chatGptService.createCompletion(
    //   this.getReasonPrompt(searchText),
    // );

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
