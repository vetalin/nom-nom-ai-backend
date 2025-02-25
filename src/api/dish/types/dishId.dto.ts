export class DishIdDto {
  id: string;
  title: string;
  imgUrl: string | null;

  constructor(id: string, title: string, imgUrl: string | null) {
    this.id = id;
    this.title = title;
    this.imgUrl = imgUrl;
  }
}
