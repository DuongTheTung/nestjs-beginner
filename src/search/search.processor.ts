import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import type { Job as BullJob } from 'bull';
import { SearchService } from './search.service';
import { SEARCH_SYNC_JOBS, SEARCH_SYNC_QUEUE } from './search.constants';

@Processor(SEARCH_SYNC_QUEUE)
export class SearchSyncProcessor {
  private readonly logger = new Logger(SearchSyncProcessor.name);

  constructor(private readonly searchService: SearchService) {}

  @Process(SEARCH_SYNC_JOBS.INDEX_JOB)
  async handleIndexJob(job: BullJob<{ id: string }>) {
    this.logger.debug(`Syncing job ${job.data.id} to Elasticsearch`);
    await this.searchService.syncJobById(job.data.id);
  }

  @Process(SEARCH_SYNC_JOBS.DELETE_JOB)
  async handleDeleteJob(job: BullJob<{ id: string }>) {
    this.logger.debug(`Removing job ${job.data.id} from Elasticsearch`);
    await this.searchService.deleteJobFromIndex(job.data.id);
  }

  @Process(SEARCH_SYNC_JOBS.INDEX_COMPANY)
  async handleIndexCompany(job: BullJob<{ id: string }>) {
    this.logger.debug(`Syncing company ${job.data.id} to Elasticsearch`);
    await this.searchService.syncCompanyById(job.data.id);
  }

  @Process(SEARCH_SYNC_JOBS.DELETE_COMPANY)
  async handleDeleteCompany(job: BullJob<{ id: string }>) {
    this.logger.debug(`Removing company ${job.data.id} from Elasticsearch`);
    await this.searchService.deleteCompanyFromIndex(job.data.id);
  }
}
