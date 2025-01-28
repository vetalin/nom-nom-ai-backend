export class ResponseSearchDishTalesDto {
  dishes: ResponseDishTalesDto[];
  text: string;

  public constructor(dishes: ResponseDishTalesDto[], text: string) {
    this.dishes = dishes;
    this.text = text;
  }
}

export class ResponseDishTalesDto {
  index?: number;
  id: string;
  title: string;
  ingredients: string;
  calories: number;
  cookingTimeSeconds: number;
  difficultyLevel: number;

  public constructor(
    id: string,
    title: string,
    ingredients: string,
    calories: number,
    cookingTimeSeconds: number,
    difficultyLevel: number,
    index?: number,
  ) {
    this.id = id;
    this.title = title;
    this.ingredients = ingredients;
    this.calories = calories;
    this.cookingTimeSeconds = cookingTimeSeconds;
    this.difficultyLevel = difficultyLevel;
    this.index = index;
  }
}
