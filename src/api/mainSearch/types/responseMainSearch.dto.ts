import { SearchView } from '../entities/search.entity';

export class ResponseMainSearchDto {
  result: boolean;
  reason?: string;
  latinText?: string;
  view?: SearchView;

  constructor(
    result: boolean,
    reason?: string,
    latinText?: string,
    view?: SearchView,
  ) {
    this.result = result;
    this.reason = reason;
    this.latinText = latinText;
    this.view = view;
  }
}
