import { Injectable } from '@nestjs/common';
import { ChatGptService } from '../../services/chatgpt.service';

@Injectable()
export class DishService {
  constructor(private chatGptService: ChatGptService) {}

  requestDishesFromGpt(searchTest: string) {
    return this.chatGptService.createCompletion(`
    Я хочу приготовить еду, но не могу определиться с выбором. 
    Помоги мне, дай рецепт блюда на основе следующих требований:
    ${searchTest}
    `);
  }
}
