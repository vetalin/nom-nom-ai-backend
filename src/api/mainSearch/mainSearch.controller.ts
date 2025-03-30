import { Body, Controller, Post, Get, Param } from '@nestjs/common';
import { MainSearchService } from './mainSearch.service';
import { ValidationPipe } from '../../pipes/validation.pipe';
import { CreateMainSearchDto } from './types/createMainSearch.dto';
import { ResponseMainSearchDto } from './types/responseMainSearch.dto';
import { ValidSearchTextDto } from './types/validSearchText.dto';
import { Search } from './entities/search.entity';

@Controller('main-search')
export class MainSearchController {
  constructor(private mainSearchService: MainSearchService) {}

  @Post()
  async mainSearch(
    @Body(new ValidationPipe()) createMainSearchDto: CreateMainSearchDto,
  ): Promise<ResponseMainSearchDto> {
    const { result, reason, uriText, view, id } =
      await this.mainSearchService.mainSearch(createMainSearchDto.searchText);
    return new ResponseMainSearchDto(result, id, reason, uriText, view);
  }

  @Get('valid-uri-texts')
  async getValidUriTexts(): Promise<ValidSearchTextDto[]> {
    return await this.mainSearchService.getAllValidUriTexts();
  }

  @Get(':id')
  async getSearchById(@Param('id') id: string): Promise<Search> {
    return await this.mainSearchService.getSearchById(id);
  }
}
