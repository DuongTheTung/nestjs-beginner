export const JOBS_INDEX = 'jobs';
export const COMPANIES_INDEX = 'companies';

export const SEARCH_SYNC_QUEUE = 'search-sync';

export const SEARCH_SYNC_JOBS = {
  INDEX_JOB: 'index-job',
  DELETE_JOB: 'delete-job',
  INDEX_COMPANY: 'index-company',
  DELETE_COMPANY: 'delete-company',
} as const;
