export class ValidSearchTextDto {
  text: string;
  uriText: string;

  constructor(text: string, uriText: string) {
    this.text = text;
    this.uriText = uriText;
  }
}
