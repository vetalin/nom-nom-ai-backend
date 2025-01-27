import { Body, Controller, Post } from '@nestjs/common';
import { MainSearchService } from './mainSearch.service';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { CreateMainSearchDto } from './types/createMainSearch.dto';
import { ResponseMainSearchDto } from './types/responseMainSearch.dto';

@Controller('main-search')
export class MainSearchController {
  constructor(private mainSearchService: MainSearchService) {}

  @Post()
  async mainSearch(
    @Body(new ValidationPipe()) createMainSearchDto: CreateMainSearchDto,
  ): Promise<ResponseMainSearchDto> {
    const { result, reason, latinText, view } =
      await this.mainSearchService.mainSearch(createMainSearchDto.searchText);
    return new ResponseMainSearchDto(result, reason, latinText, view);
  }
}
