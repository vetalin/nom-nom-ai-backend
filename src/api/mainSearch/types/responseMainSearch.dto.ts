import { SearchView } from '../entities/search.entity';

export class ResponseMainSearchDto {
  id?: string;
  result: boolean;
  reason?: string;
  uriText?: string;
  view?: SearchView;

  constructor(
    result: boolean,
    id?: string,
    reason?: string,
    uriText?: string,
    view?: SearchView,
  ) {
    this.result = result;
    this.reason = reason;
    this.uriText = uriText;
    this.view = view;
    this.id = id;
  }
}
