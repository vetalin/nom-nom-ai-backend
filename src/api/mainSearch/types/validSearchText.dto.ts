export class ValidSearchTextDto {
  text: string;
  uriText: string;
  id: string;

  constructor(id: string, text: string, uriText: string) {
    this.id = id;
    this.text = text;
    this.uriText = uriText;
  }
}
