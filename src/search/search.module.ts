import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { MongooseModule } from '@nestjs/mongoose';
import { Job, JobSchema } from '../jobs/schemas/job.schema';
import { Company, CompanySchema } from '../companies/schemas/company.schema';
import { SEARCH_SYNC_QUEUE } from './search.constants';
import { SearchService } from './search.service';
import { SearchSyncProcessor } from './search.processor';
import { SearchController } from './search.controller';

@Global()
@Module({
  imports: [
    BullModule.registerQueue({
      name: SEARCH_SYNC_QUEUE,
    }),
    MongooseModule.forFeature([
      { name: Job.name, schema: JobSchema },
      { name: Company.name, schema: CompanySchema },
    ]),
  ],
  controllers: [SearchController],
  providers: [SearchService, SearchSyncProcessor],
  exports: [SearchService],
})
export class SearchModule {}
