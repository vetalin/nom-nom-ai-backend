import { SearchView } from '../entities/search.entity';

export interface MainSearchResult {
  result: boolean;
  reason?: string;
  view?: SearchView;
  latinText?: string;
}
