export type ViewType = 'dish';

export class ResponseMainSearchDto {
  result: boolean;
  view: ViewType;

  constructor(result: boolean, view: ViewType) {
    this.result = result;
    this.view = view;
  }
}
