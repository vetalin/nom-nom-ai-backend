import { Injectable } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';

@Injectable()
export class MainSearchService {
  constructor(private chatGptService: ChatGptService) {}

  async mainSearch(
    searchText: string,
  ): Promise<{ result: boolean; reason?: string }> {
    // TODO: Здесь должен быть поиск в БД
    const existingSearch = null; // Заглушка для демонстрации

    if (existingSearch) {
      // TODO: Проверка валидности и режима из БД
      return {
        result: true,
      };
    }

    const validationResult = await this.chatGptService.createCompletion(
      this.getPrompt(searchText),
    );

    const isValid = JSON.parse(validationResult);

    if (isValid) {
      return {
        result: true,
      };
    }

    const reason = await this.chatGptService.createCompletion(
      this.getReasonPrompt(searchText),
    );

    return {
      result: isValid,
      reason,
    };
  }

  private getReasonPrompt(searchText: string): string {
    const markdownPrompt = this.chatGptService.promptMarkdown();
    return `
    ${markdownPrompt}
    Пользователь отправил следующий запрос: "${searchText}"
    
    Этот запрос не связан с поиском блюд или рецептов.
    Предложи пользователю, как лучше сформулировать запрос, чтобы найти интересующие его блюда или рецепты.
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
