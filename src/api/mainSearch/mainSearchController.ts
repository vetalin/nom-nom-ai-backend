import { Body, Controller, Post } from '@nestjs/common';
import { MainSearchService } from './mainSearch.service';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { CreateMainSearchDto } from './createMainSearch.dto';

@Controller('main-search')
export class MainSearchController {
  constructor(private mainSearchService: MainSearchService) {}

  @Post()
  mainSearch(
    @Body(new ValidationPipe()) createMainSearchDto: CreateMainSearchDto,
  ) {
    return this.mainSearchService.mainSearch(createMainSearchDto.searchText);
  }
}
