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
  imageUrl: string | null;
  nextCursor?: string | null;
  isFavorite?: boolean;
  createdAt?: string;

  public constructor(
    id: string,
    title: string,
    ingredients: string,
    calories: number,
    cookingTimeSeconds: number,
    difficultyLevel: number,
    index?: number,
    imageUrl: string | null = null,
    nextCursor?: string | null,
    isFavorite?: boolean,
    createdAt?: string,
  ) {
    this.id = id;
    this.title = title;
    this.ingredients = ingredients;
    this.calories = calories;
    this.cookingTimeSeconds = cookingTimeSeconds;
    this.difficultyLevel = difficultyLevel;
    this.index = index;
    this.imageUrl = imageUrl;
    this.nextCursor = nextCursor;
    this.isFavorite = isFavorite;
    this.createdAt = createdAt;
  }
}
