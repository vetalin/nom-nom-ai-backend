import { Injectable } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';
import { ViewType } from './types/responseMainSearch.dto';
import {
  ValidationSearchSchema,
  validationSearchSchema,
} from './types/ValidationSearchSchema';

@Injectable()
export class MainSearchService {
  constructor(private chatGptService: ChatGptService) {}

  async mainSearch(
    searchText: string,
  ): Promise<{ result: boolean; view: ViewType }> {
    // TODO: Здесь должен быть поиск в БД
    const existingSearch = null; // Заглушка для демонстрации

    if (existingSearch) {
      // TODO: Проверка валидности и режима из БД
      return {
        result: true,
        view: 'dish',
      };
    }

    const validationPrompt = `
    Проверь, является ли следующий текст валидным запросом для поиска рецепта блюда.
    Если текст содержит описание еды, ингредиентов или кулинарных предпочтений - это валидный запрос.
    Если текст не связан с едой или рецептами - это невалидный запрос.
    
    Текст: ${searchText}
    `;

    const validationResult =
      await this.chatGptService.createCompletionStructure<ValidationSearchSchema>(
        validationPrompt,
        validationSearchSchema,
        undefined,
        'validation',
      );

    return {
      result: validationResult.isValid,
      view: 'dish',
    };
  }
}
