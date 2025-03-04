import { SearchView } from '../entities/search.entity';
import { Search } from '../entities/search.entity';

export interface MainSearchResult {
  result: boolean;
  reason?: string;
  view?: SearchView;
  uriText?: string;
  search?: Search;
  id?: string;
}
