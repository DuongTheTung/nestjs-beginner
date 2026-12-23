import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public, ResponseMessage } from '../decorator/customize';
import { SearchService } from './search.service';

@ApiTags('search')
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Kiểm tra trạng thái kết nối Elasticsearch' })
  @ResponseMessage('Elasticsearch health status')
  getHealth() {
    return this.searchService.getHealth();
  }

  @Public()
  @Get('jobs')
  @ApiOperation({ summary: 'Tìm kiếm & lọc việc làm bằng Elasticsearch (có fallback MongoDB)' })
  @ResponseMessage('Search jobs')
  searchJobs(
    @Query('q') q?: string,
    @Query('skills') skills?: string,
    @Query('location') location?: string,
    @Query('level') level?: string,
    @Query('minSalary') minSalary?: string,
    @Query('maxSalary') maxSalary?: string,
    @Query('current') current?: string,
    @Query('pageSize') pageSize?: string,
    @Query('sort') sort?: string,
  ) {
    return this.searchService.searchJobs({
      q,
      skills: skills ? skills.split(',').filter(Boolean) : undefined,
      location: location ? location.split(',').filter(Boolean) : undefined,
      level: level ? level.split(',').filter(Boolean) : undefined,
      minSalary: minSalary !== undefined && minSalary !== '' ? Number(minSalary) : undefined,
      maxSalary: maxSalary !== undefined && maxSalary !== '' ? Number(maxSalary) : undefined,
      current: current ? Number(current) : 1,
      pageSize: pageSize ? Number(pageSize) : 10,
      sort,
    });
  }

  @Public()
  @Get('jobs/suggest')
  @ApiOperation({ summary: 'Gợi ý từ khóa autocomplete cho việc làm' })
  @ResponseMessage('Job search suggestions')
  suggestJobs(@Query('q') q = '', @Query('size') size?: string) {
    return this.searchService.suggestJobs(q, size ? Number(size) : 8);
  }

  @Public()
  @Get('jobs/:id/similar')
  @ApiOperation({ summary: 'Gợi ý các việc làm tương tự (More Like This)' })
  @ResponseMessage('Fetch similar jobs')
  findSimilarJobs(@Param('id') id: string, @Query('size') size?: string) {
    return this.searchService.findSimilarJobs(id, size ? Number(size) : 4);
  }

  @Public()
  @Get('companies')
  @ApiOperation({ summary: 'Tìm kiếm công ty bằng Elasticsearch (có fallback MongoDB)' })
  @ResponseMessage('Search companies')
  searchCompanies(
    @Query('q') q?: string,
    @Query('current') current?: string,
    @Query('pageSize') pageSize?: string,
    @Query('sort') sort?: string,
  ) {
    return this.searchService.searchCompanies({
      q,
      current: current ? Number(current) : 1,
      pageSize: pageSize ? Number(pageSize) : 10,
      sort,
    });
  }

  @Public()
  @Post('reindex')
  @ApiOperation({ summary: 'Đồng bộ lại toàn bộ Jobs & Companies từ MongoDB sang Elasticsearch' })
  @ResponseMessage('Reindex Elasticsearch completed')
  reindexAll() {
    return this.searchService.reindexAll();
  }
}
