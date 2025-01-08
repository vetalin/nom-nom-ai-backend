export class ResponseDishTalesDto {
  id: string;
  title: string;
  ingredients: string;

  public constructor(id: string, title: string, ingredients: string) {
    this.id = id;
    this.title = title;
    this.ingredients = ingredients;
  }
}
