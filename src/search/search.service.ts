import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { InjectModel } from '@nestjs/mongoose';
import type { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import { Client } from '@elastic/elasticsearch';
import mongoose from 'mongoose';
import { Job, JobDocument } from '../jobs/schemas/job.schema';
import { Company, CompanyDocument } from '../companies/schemas/company.schema';
import {
  COMPANIES_INDEX,
  JOBS_INDEX,
  SEARCH_SYNC_JOBS,
  SEARCH_SYNC_QUEUE,
} from './search.constants';
import type {
  ChatbotSearchParams,
  CompanySearchDocument,
  JobSearchDocument,
  SearchCompaniesQuery,
  SearchJobsQuery,
} from './search.types';

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger(SearchService.name);
  private readonly client: Client | null;
  private isEsAvailable = false;
  private lastPingAt = 0;
  private readonly pingCacheTtlMs = 15_000;

  constructor(
    private readonly configService: ConfigService,
    @InjectQueue(SEARCH_SYNC_QUEUE)
    private readonly searchSyncQueue: Queue,
    @InjectModel(Job.name)
    private readonly jobModel: SoftDeleteModel<JobDocument>,
    @InjectModel(Company.name)
    private readonly companyModel: SoftDeleteModel<CompanyDocument>,
  ) {
    const node = this.configService.get<string>('ELASTICSEARCH_NODE')?.trim();
    if (!node) {
      this.logger.warn(
        'ELASTICSEARCH_NODE is not configured. Search will use MongoDB fallback.',
      );
      this.client = null;
      return;
    }

    const username = this.configService
      .get<string>('ELASTICSEARCH_USERNAME')
      ?.trim();
    const password = this.configService
      .get<string>('ELASTICSEARCH_PASSWORD')
      ?.trim();

    this.client = new Client({
      node,
      ...(username && password ? { auth: { username, password } } : {}),
      requestTimeout: 5000,
      maxRetries: 1,
    });
  }

  onModuleInit() {
    // Khởi tạo index bất đồng bộ để không chặn app startup nếu ES chưa bật
    void this.bootstrapIndices();
  }

  private async bootstrapIndices() {
    const available = await this.checkAvailability(true);
    if (!available) {
      this.logger.warn(
        'Elasticsearch is currently unreachable. Endpoints will fall back to MongoDB until Elasticsearch is up.',
      );
      return;
    }

    try {
      await this.ensureIndices();
      const [jobsCount, companiesCount] = await Promise.all([
        this.getIndexDocCount(JOBS_INDEX),
        this.getIndexDocCount(COMPANIES_INDEX),
      ]);

      if (jobsCount === 0 && companiesCount === 0) {
        const res = await this.reindexAll();
        this.logger.log(
          `Auto-reindexed initial data into Elasticsearch: ${res.jobsIndexed} jobs, ${res.companiesIndexed} companies`,
        );
      } else {
        this.logger.log(
          `Elasticsearch ready (${jobsCount} jobs, ${companiesCount} companies indexed)`,
        );
      }
    } catch (error: any) {
      this.logger.warn(
        `Elasticsearch bootstrap warning: ${error?.message || error}`,
      );
    }
  }

  async checkAvailability(force = false): Promise<boolean> {
    if (!this.client) return false;
    const now = Date.now();
    if (!force && now - this.lastPingAt < this.pingCacheTtlMs) {
      return this.isEsAvailable;
    }

    this.lastPingAt = now;
    try {
      await this.client.ping({}, { requestTimeout: 2000 });
      this.isEsAvailable = true;
    } catch {
      this.isEsAvailable = false;
    }
    return this.isEsAvailable;
  }

  async getHealth() {
    const available = await this.checkAvailability(true);
    if (!available) {
      return {
        status: 'offline',
        node: this.configService.get<string>('ELASTICSEARCH_NODE') || null,
        indices: {
          [JOBS_INDEX]: 0,
          [COMPANIES_INDEX]: 0,
        },
      };
    }

    const [jobsCount, companiesCount] = await Promise.all([
      this.getIndexDocCount(JOBS_INDEX),
      this.getIndexDocCount(COMPANIES_INDEX),
    ]);

    return {
      status: 'online',
      node: this.configService.get<string>('ELASTICSEARCH_NODE') || null,
      indices: {
        [JOBS_INDEX]: jobsCount,
        [COMPANIES_INDEX]: companiesCount,
      },
    };
  }

  private async getIndexDocCount(index: string): Promise<number> {
    if (!this.client) return 0;
    try {
      const exists = await this.client.indices.exists({ index });
      if (!exists) return 0;
      const res = await this.client.count({ index });
      return res.count ?? 0;
    } catch {
      return 0;
    }
  }

  async ensureIndices() {
    if (!this.client) return;

    const viSettings: any = {
      analysis: {
        filter: {
          autocomplete_filter: {
            type: 'edge_ngram',
            min_gram: 2,
            max_gram: 20,
          },
        },
        analyzer: {
          vi_analyzer: {
            type: 'custom',
            tokenizer: 'standard',
            filter: ['lowercase', 'asciifolding'],
          },
          vi_autocomplete: {
            type: 'custom',
            tokenizer: 'standard',
            filter: ['lowercase', 'asciifolding', 'autocomplete_filter'],
          },
        },
      },
    };

    const jobsExists = await this.client.indices.exists({ index: JOBS_INDEX });
    if (!jobsExists) {
      await this.client.indices.create({
        index: JOBS_INDEX,
        settings: viSettings,
        mappings: {
          properties: {
            name: {
              type: 'text',
              analyzer: 'vi_analyzer',
              fields: {
                keyword: { type: 'keyword', ignore_above: 256 },
                autocomplete: {
                  type: 'text',
                  analyzer: 'vi_autocomplete',
                  search_analyzer: 'vi_analyzer',
                },
              },
            },
            skills: {
              type: 'text',
              analyzer: 'vi_analyzer',
              fields: {
                keyword: { type: 'keyword', ignore_above: 256 },
              },
            },
            company: {
              properties: {
                _id: { type: 'keyword' },
                name: {
                  type: 'text',
                  analyzer: 'vi_analyzer',
                  fields: {
                    keyword: { type: 'keyword', ignore_above: 256 },
                    autocomplete: {
                      type: 'text',
                      analyzer: 'vi_autocomplete',
                      search_analyzer: 'vi_analyzer',
                    },
                  },
                },
                logo: { type: 'keyword', index: false },
              },
            },
            location: {
              type: 'keyword',
              fields: {
                text: { type: 'text', analyzer: 'vi_analyzer' },
              },
            },
            locationLabel: {
              type: 'text',
              analyzer: 'vi_analyzer',
            },
            level: {
              type: 'keyword',
              fields: {
                text: { type: 'text', analyzer: 'vi_analyzer' },
              },
            },
            salary: { type: 'double' },
            quantity: { type: 'integer' },
            description: { type: 'text', index: false },
            descriptionText: { type: 'text', analyzer: 'vi_analyzer' },
            startDate: { type: 'date' },
            endDate: { type: 'date' },
            isActive: { type: 'boolean' },
            isDeleted: { type: 'boolean' },
            createdAt: { type: 'date' },
            updatedAt: { type: 'date' },
          },
        },
      });
      this.logger.log(`Created Elasticsearch index "${JOBS_INDEX}"`);
    } else {
      // Đảm bảo field locationLabel được bổ sung vào mapping nếu index đã tạo trước đó
      try {
        await this.client.indices.putMapping({
          index: JOBS_INDEX,
          properties: {
            locationLabel: {
              type: 'text',
              analyzer: 'vi_analyzer',
            },
          },
        });
      } catch {
        // Ignore if mapping already exists
      }
    }

    const companiesExists = await this.client.indices.exists({
      index: COMPANIES_INDEX,
    });
    if (!companiesExists) {
      await this.client.indices.create({
        index: COMPANIES_INDEX,
        settings: viSettings,
        mappings: {
          properties: {
            name: {
              type: 'text',
              analyzer: 'vi_analyzer',
              fields: {
                keyword: { type: 'keyword', ignore_above: 256 },
                autocomplete: {
                  type: 'text',
                  analyzer: 'vi_autocomplete',
                  search_analyzer: 'vi_analyzer',
                },
              },
            },
            address: {
              type: 'text',
              analyzer: 'vi_analyzer',
              fields: {
                keyword: { type: 'keyword', ignore_above: 256 },
              },
            },
            description: { type: 'text', index: false },
            descriptionText: { type: 'text', analyzer: 'vi_analyzer' },
            logo: { type: 'keyword', index: false },
            isDeleted: { type: 'boolean' },
            createdAt: { type: 'date' },
            updatedAt: { type: 'date' },
          },
        },
      });
      this.logger.log(`Created Elasticsearch index "${COMPANIES_INDEX}"`);
    }
  }

  // ===================== QUEUE HELPERS (ASYNC SYNC) =====================

  async enqueueJobIndex(jobId: string) {
    try {
      await this.searchSyncQueue.add(
        SEARCH_SYNC_JOBS.INDEX_JOB,
        { id: jobId },
        { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: true },
      );
    } catch {
      // Fallback đồng bộ trực tiếp nếu Redis/Bull tạm gián đoạn
      void this.syncJobById(jobId);
    }
  }

  async enqueueJobDelete(jobId: string) {
    try {
      await this.searchSyncQueue.add(
        SEARCH_SYNC_JOBS.DELETE_JOB,
        { id: jobId },
        { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: true },
      );
    } catch {
      void this.deleteJobFromIndex(jobId);
    }
  }

  async enqueueCompanyIndex(companyId: string) {
    try {
      await this.searchSyncQueue.add(
        SEARCH_SYNC_JOBS.INDEX_COMPANY,
        { id: companyId },
        { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: true },
      );
    } catch {
      void this.syncCompanyById(companyId);
    }
  }

  async enqueueCompanyDelete(companyId: string) {
    try {
      await this.searchSyncQueue.add(
        SEARCH_SYNC_JOBS.DELETE_COMPANY,
        { id: companyId },
        { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: true },
      );
    } catch {
      void this.deleteCompanyFromIndex(companyId);
    }
  }

  // ===================== DIRECT INDEXING =====================

  async syncJobById(jobId: string) {
    if (!(await this.checkAvailability())) return;
    if (!mongoose.Types.ObjectId.isValid(jobId)) return;

    const job = await this.jobModel.findById(jobId).lean();
    if (!job || job.isDeleted) {
      await this.deleteJobFromIndex(jobId);
      return;
    }

    await this.ensureIndices();
    const doc = this.toJobSearchDoc(job);
    await this.client!.index({
      index: JOBS_INDEX,
      id: String(job._id),
      document: doc,
    });
  }

  async deleteJobFromIndex(jobId: string) {
    if (!(await this.checkAvailability())) return;
    try {
      await this.client!.delete({
        index: JOBS_INDEX,
        id: jobId,
      });
    } catch (error: any) {
      if (error?.meta?.statusCode !== 404) {
        this.logger.warn(`Failed to delete job ${jobId} from ES: ${error?.message}`);
      }
    }
  }

  async syncCompanyById(companyId: string) {
    if (!(await this.checkAvailability())) return;
    if (!mongoose.Types.ObjectId.isValid(companyId)) return;

    const company = await this.companyModel.findById(companyId).lean();
    if (!company || company.isDeleted) {
      await this.deleteCompanyFromIndex(companyId);
      return;
    }

    await this.ensureIndices();
    const doc = this.toCompanySearchDoc(company);
    await this.client!.index({
      index: COMPANIES_INDEX,
      id: String(company._id),
      document: doc,
    });
  }

  async deleteCompanyFromIndex(companyId: string) {
    if (!(await this.checkAvailability())) return;
    try {
      await this.client!.delete({
        index: COMPANIES_INDEX,
        id: companyId,
      });
    } catch (error: any) {
      if (error?.meta?.statusCode !== 404) {
        this.logger.warn(
          `Failed to delete company ${companyId} from ES: ${error?.message}`,
        );
      }
    }
  }

  async reindexAll() {
    const available = await this.checkAvailability(true);
    if (!available || !this.client) {
      return {
        status: 'offline',
        message: 'Elasticsearch is not reachable',
        jobsIndexed: 0,
        companiesIndexed: 0,
      };
    }

    await this.ensureIndices();

    const [jobs, companies] = await Promise.all([
      this.jobModel.find({ isDeleted: { $ne: true } }).lean(),
      this.companyModel.find({ isDeleted: { $ne: true } }).lean(),
    ]);

    if (jobs.length > 0) {
      const jobOps = jobs.flatMap((j) => {
        const doc = this.toJobSearchDoc(j);
        return [{ index: { _index: JOBS_INDEX, _id: String(j._id) } }, doc];
      });
      const bulkJobs = await this.client.bulk({ refresh: true, operations: jobOps });
      if (bulkJobs.errors) {
        const firstErr = bulkJobs.items.find((i) => i.index?.error)?.index?.error;
        this.logger.warn(`Bulk jobs reindex had errors: ${JSON.stringify(firstErr)}`);
      }
    }

    if (companies.length > 0) {
      const companyOps = companies.flatMap((c) => {
        const doc = this.toCompanySearchDoc(c);
        return [{ index: { _index: COMPANIES_INDEX, _id: String(c._id) } }, doc];
      });
      const bulkCompanies = await this.client.bulk({
        refresh: true,
        operations: companyOps,
      });
      if (bulkCompanies.errors) {
        const firstErr = bulkCompanies.items.find((i) => i.index?.error)?.index?.error;
        this.logger.warn(
          `Bulk companies reindex had errors: ${JSON.stringify(firstErr)}`,
        );
      }
    }

    return {
      status: 'ok',
      jobsIndexed: jobs.length,
      companiesIndexed: companies.length,
    };
  }

  // ===================== 1.1: SEARCH JOBS =====================

  async searchJobs(params: SearchJobsQuery) {
    const current = Math.max(1, Number(params.current) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(params.pageSize) || 10));
    const rawQ = params.q?.trim();
    const { detectedLocations, remainingQuery } = this.extractLocationFromQuery(
      rawQ || '',
    );
    const q = remainingQuery || undefined;
    const skills = (params.skills || []).map((s) => s.trim()).filter(Boolean);
    const explicitLocations = (params.location || [])
      .map((l) => l.trim().toUpperCase())
      .filter((l) => l && l !== 'ALL');
    const locations =
      explicitLocations.length > 0 ? explicitLocations : detectedLocations;
    const levels = (params.level || [])
      .map((lv) => lv.trim().toUpperCase())
      .filter(Boolean);
    const minSalary =
      params.minSalary !== undefined && !isNaN(Number(params.minSalary))
        ? Number(params.minSalary)
        : undefined;
    const maxSalary =
      params.maxSalary !== undefined && !isNaN(Number(params.maxSalary))
        ? Number(params.maxSalary)
        : undefined;
    const isActive = params.isActive !== undefined ? params.isActive : true;
    const sort = params.sort || (q ? 'relevance' : '-updatedAt');

    if (await this.checkAvailability()) {
      try {
        const must: any[] = [];
        const filter: any[] = [{ term: { isDeleted: false } }];

        if (isActive !== undefined) {
          filter.push({ term: { isActive } });
        }

        if (q) {
          must.push({
            bool: {
              should: [
                {
                  multi_match: {
                    query: q,
                    type: 'best_fields',
                    fields: [
                      'name^5',
                      'skills^4',
                      'locationLabel^4',
                      'company.name^3',
                      'level.text^2',
                      'descriptionText^0.8',
                    ],
                    fuzziness: 'AUTO',
                    prefix_length: 1,
                    minimum_should_match: '75%',
                  },
                },
                {
                  multi_match: {
                    query: q,
                    fields: ['name.autocomplete^2', 'company.name.autocomplete^1.5'],
                    operator: 'and',
                  },
                },
              ],
              minimum_should_match: 1,
            },
          });
        }

        if (skills.length > 0) {
          filter.push({
            bool: {
              should: skills.map((skill) => ({
                match: {
                  skills: {
                    query: skill,
                    operator: 'and',
                  },
                },
              })),
              minimum_should_match: 1,
            },
          });
        }

        if (locations.length > 0) {
          filter.push({ terms: { location: locations } });
        }

        if (levels.length > 0) {
          filter.push({ terms: { level: levels } });
        }

        if (minSalary !== undefined || maxSalary !== undefined) {
          const range: Record<string, number> = {};
          if (minSalary !== undefined) range.gte = minSalary;
          if (maxSalary !== undefined) range.lte = maxSalary;
          filter.push({ range: { salary: range } });
        }

        const esSort: any[] = [];
        if (sort === '-salary') {
          esSort.push({ salary: { order: 'desc' } }, { updatedAt: { order: 'desc' } });
        } else if (sort === 'salary') {
          esSort.push({ salary: { order: 'asc' } }, { updatedAt: { order: 'desc' } });
        } else if (sort === 'relevance' && q) {
          esSort.push('_score', { updatedAt: { order: 'desc' } });
        } else {
          esSort.push({ updatedAt: { order: 'desc' } });
        }

        const response = await this.client!.search<JobSearchDocument>({
          index: JOBS_INDEX,
          from: (current - 1) * pageSize,
          size: pageSize,
          query: {
            bool: {
              must: must.length > 0 ? must : [{ match_all: {} }],
              filter,
            },
          },
          sort: esSort,
          aggs: {
            locations: { terms: { field: 'location', size: 10 } },
            levels: { terms: { field: 'level', size: 10 } },
            skills: { terms: { field: 'skills.keyword', size: 15 } },
          },
        });

        const total =
          typeof response.hits.total === 'number'
            ? response.hits.total
            : response.hits.total?.value ?? 0;

        const result = response.hits.hits
          .filter((hit) => hit._source)
          .map((hit) => this.fromJobSearchDoc(hit._id || '', hit._source!));

        const aggs: any = response.aggregations || {};

        return {
          meta: {
            current,
            pageSize,
            pages: Math.ceil(total / pageSize),
            total,
            engine: 'elasticsearch',
          },
          facets: {
            locations: aggs.locations?.buckets || [],
            levels: aggs.levels?.buckets || [],
            skills: aggs.skills?.buckets || [],
          },
          result,
        };
      } catch (error: any) {
        this.logger.warn(
          `ES searchJobs failed, falling back to MongoDB: ${error?.message}`,
        );
      }
    }

    return this.searchJobsMongoFallback({
      q,
      skills,
      location: locations,
      level: levels,
      minSalary,
      maxSalary,
      isActive,
      current,
      pageSize,
      sort,
    });
  }

  async suggestJobs(q: string, size = 8): Promise<string[]> {
    const trimmed = q?.trim();
    if (!trimmed) return [];

    const { detectedLocations, remainingQuery } =
      this.extractLocationFromQuery(trimmed);

    if (await this.checkAvailability()) {
      try {
        const filter: any[] = [
          { term: { isDeleted: false } },
          { term: { isActive: true } },
        ];
        if (detectedLocations.length > 0) {
          filter.push({ terms: { location: detectedLocations } });
        }

        const must: any[] = remainingQuery
          ? [
              {
                multi_match: {
                  query: remainingQuery,
                  type: 'best_fields',
                  fields: [
                    'name.autocomplete^3',
                    'name^2',
                    'skills^2',
                    'locationLabel^2',
                    'company.name.autocomplete^1.5',
                  ],
                  fuzziness: 'AUTO',
                  minimum_should_match: '75%',
                },
              },
            ]
          : [{ match_all: {} }];

        const response = await this.client!.search<JobSearchDocument>({
          index: JOBS_INDEX,
          size,
          _source: ['name', 'company.name', 'skills'],
          query: {
            bool: {
              filter,
              must,
            },
          },
        });

        const suggestions = new Set<string>();
        for (const hit of response.hits.hits) {
          if (hit._source?.name) suggestions.add(hit._source.name);
        }
        return Array.from(suggestions).slice(0, size);
      } catch (error: any) {
        this.logger.warn(`ES suggestJobs failed: ${error?.message}`);
      }
    }

    // MongoDB fallback
    const mongoFilter: Record<string, any> = {
      isDeleted: { $ne: true },
      isActive: true,
    };
    if (detectedLocations.length > 0) {
      mongoFilter.location = { $in: detectedLocations };
    }
    if (remainingQuery) {
      const regex = new RegExp(this.escapeRegex(remainingQuery), 'i');
      mongoFilter.$or = [
        { name: regex },
        { skills: regex },
        { 'company.name': regex },
      ];
    }

    const jobs = await this.jobModel
      .find(mongoFilter)
      .select('name')
      .limit(size)
      .lean();

    return Array.from(new Set(jobs.map((j) => j.name).filter(Boolean))).slice(
      0,
      size,
    );
  }

  async findSimilarJobs(jobId: string, size = 4) {
    if (!mongoose.Types.ObjectId.isValid(jobId)) return [];

    if (await this.checkAvailability()) {
      try {
        const response = await this.client!.search<JobSearchDocument>({
          index: JOBS_INDEX,
          size,
          query: {
            bool: {
              must: [
                {
                  more_like_this: {
                    fields: ['name', 'skills', 'level.text', 'location.text', 'descriptionText'],
                    like: [{ _index: JOBS_INDEX, _id: jobId }],
                    min_term_freq: 1,
                    min_doc_freq: 1,
                    max_query_terms: 15,
                  },
                },
              ],
              filter: [
                { term: { isDeleted: false } },
                { term: { isActive: true } },
              ],
              must_not: [{ ids: { values: [jobId] } }],
            },
          },
        });

        const hits = response.hits.hits
          .filter((hit) => hit._source)
          .map((hit) => this.fromJobSearchDoc(hit._id || '', hit._source!));

        if (hits.length > 0) return hits;
      } catch (error: any) {
        this.logger.warn(`ES findSimilarJobs failed: ${error?.message}`);
      }
    }

    // MongoDB fallback: tìm theo skills hoặc location/level
    const currentJob = await this.jobModel.findById(jobId).lean();
    if (!currentJob) return [];

    const orConditions: any[] = [];
    if (currentJob.skills?.length) {
      orConditions.push({ skills: { $in: currentJob.skills } });
    }
    if (currentJob.location) {
      orConditions.push({ location: currentJob.location });
    }
    if (currentJob.level) {
      orConditions.push({ level: currentJob.level });
    }

    return this.jobModel
      .find({
        _id: { $ne: currentJob._id },
        isDeleted: { $ne: true },
        isActive: true,
        ...(orConditions.length > 0 ? { $or: orConditions } : {}),
      })
      .sort({ updatedAt: -1 })
      .limit(size)
      .lean();
  }

  // ===================== 1.3: SEARCH COMPANIES =====================

  async searchCompanies(params: SearchCompaniesQuery) {
    const current = Math.max(1, Number(params.current) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(params.pageSize) || 10));
    const q = params.q?.trim();
    const sort = params.sort || (q ? 'relevance' : '-updatedAt');

    if (await this.checkAvailability()) {
      try {
        const must: any[] = [];
        const filter: any[] = [{ term: { isDeleted: false } }];

        if (q) {
          must.push({
            bool: {
              should: [
                {
                  multi_match: {
                    query: q,
                    type: 'best_fields',
                    fields: ['name^4', 'address^2.5', 'descriptionText^0.8'],
                    fuzziness: 'AUTO',
                    prefix_length: 1,
                    minimum_should_match: '75%',
                  },
                },
                {
                  match: {
                    'name.autocomplete': {
                      query: q,
                      operator: 'and',
                      boost: 2,
                    },
                  },
                },
              ],
              minimum_should_match: 1,
            },
          });
        }

        const esSort: any[] =
          sort === 'relevance' && q
            ? ['_score', { updatedAt: { order: 'desc' } }]
            : [{ updatedAt: { order: 'desc' } }];

        const response = await this.client!.search<CompanySearchDocument>({
          index: COMPANIES_INDEX,
          from: (current - 1) * pageSize,
          size: pageSize,
          query: {
            bool: {
              must: must.length > 0 ? must : [{ match_all: {} }],
              filter,
            },
          },
          sort: esSort,
        });

        const total =
          typeof response.hits.total === 'number'
            ? response.hits.total
            : response.hits.total?.value ?? 0;

        const result = response.hits.hits
          .filter((hit) => hit._source)
          .map((hit) => this.fromCompanySearchDoc(hit._id || '', hit._source!));

        return {
          meta: {
            current,
            pageSize,
            pages: Math.ceil(total / pageSize),
            total,
            engine: 'elasticsearch',
          },
          result,
        };
      } catch (error: any) {
        this.logger.warn(
          `ES searchCompanies failed, falling back to MongoDB: ${error?.message}`,
        );
      }
    }

    return this.searchCompaniesMongoFallback({ q, current, pageSize });
  }

  // ===================== 1.2: CHATBOT RETRIEVAL =====================

  async searchForChatbot(params: ChatbotSearchParams): Promise<{
    jobs: any[];
    companies: any[];
    usedElasticsearch: boolean;
  } | null> {
    if (!(await this.checkAvailability())) {
      return null;
    }

    const jobLimit = params.jobLimit ?? 10;
    const companyLimit = params.companyLimit ?? 5;
    const q = params.query?.trim();

    try {
      const jobFilter: any[] = [
        { term: { isDeleted: false } },
        { term: { isActive: true } },
      ];
      if (params.location) {
        jobFilter.push({ term: { location: params.location.toUpperCase() } });
      }
      if (params.minSalary !== undefined || params.maxSalary !== undefined) {
        const range: Record<string, number> = {};
        if (params.minSalary !== undefined) range.gte = params.minSalary;
        if (params.maxSalary !== undefined) range.lte = params.maxSalary;
        jobFilter.push({ range: { salary: range } });
      }

      const jobQuery: any = q
        ? {
            bool: {
              filter: jobFilter,
              should: [
                {
                  multi_match: {
                    query: q,
                    fields: [
                      'name^4',
                      'skills^3',
                      'company.name^2.5',
                      'location.text^1.5',
                      'level.text^1.5',
                      'descriptionText^1',
                    ],
                    fuzziness: 'AUTO',
                    prefix_length: 1,
                  },
                },
              ],
            },
          }
        : { bool: { filter: jobFilter } };

      const companyQuery: any = q
        ? {
            bool: {
              filter: [{ term: { isDeleted: false } }],
              should: [
                {
                  multi_match: {
                    query: q,
                    fields: ['name^4', 'address^2', 'descriptionText^1'],
                    fuzziness: 'AUTO',
                    prefix_length: 1,
                  },
                },
              ],
            },
          }
        : { bool: { filter: [{ term: { isDeleted: false } }] } };

      const [jobRes, companyRes] = await Promise.all([
        this.client!.search<JobSearchDocument>({
          index: JOBS_INDEX,
          size: jobLimit,
          query: jobQuery,
          sort: ['_score', { updatedAt: { order: 'desc' } }],
        }),
        this.client!.search<CompanySearchDocument>({
          index: COMPANIES_INDEX,
          size: companyLimit,
          query: companyQuery,
          sort: ['_score', { updatedAt: { order: 'desc' } }],
        }),
      ]);

      return {
        jobs: jobRes.hits.hits
          .filter((h) => h._source)
          .map((h) => this.fromJobSearchDoc(h._id || '', h._source!)),
        companies: companyRes.hits.hits
          .filter((h) => h._source)
          .map((h) => this.fromCompanySearchDoc(h._id || '', h._source!)),
        usedElasticsearch: true,
      };
    } catch (error: any) {
      this.logger.warn(
        `ES searchForChatbot failed, falling back to MongoDB: ${error?.message}`,
      );
      return null;
    }
  }

  // ===================== MONGODB FALLBACKS =====================

  private async searchJobsMongoFallback(params: {
    q?: string;
    skills: string[];
    location: string[];
    level: string[];
    minSalary?: number;
    maxSalary?: number;
    isActive?: boolean;
    current: number;
    pageSize: number;
    sort: string;
  }) {
    const filter: Record<string, any> = { isDeleted: { $ne: true } };
    if (params.isActive !== undefined) filter.isActive = params.isActive;

    if (params.q) {
      const regex = new RegExp(this.escapeRegex(params.q), 'i');
      filter.$or = [
        { name: regex },
        { skills: regex },
        { 'company.name': regex },
        { description: regex },
        { location: regex },
        { level: regex },
      ];
    }

    if (params.skills.length > 0) {
      filter.skills = {
        $in: params.skills.map((s) => new RegExp(this.escapeRegex(s), 'i')),
      };
    }

    if (params.location.length > 0) {
      filter.location = { $in: params.location };
    }

    if (params.level.length > 0) {
      filter.level = { $in: params.level };
    }

    if (params.minSalary !== undefined || params.maxSalary !== undefined) {
      filter.salary = {};
      if (params.minSalary !== undefined) filter.salary.$gte = params.minSalary;
      if (params.maxSalary !== undefined) filter.salary.$lte = params.maxSalary;
    }

    const sortObj: Record<string, 1 | -1> =
      params.sort === '-salary'
        ? { salary: -1, updatedAt: -1 }
        : params.sort === 'salary'
          ? { salary: 1, updatedAt: -1 }
          : { updatedAt: -1 };

    const offset = (params.current - 1) * params.pageSize;
    const [total, result] = await Promise.all([
      this.jobModel.countDocuments(filter),
      this.jobModel
        .find(filter)
        .sort(sortObj)
        .skip(offset)
        .limit(params.pageSize)
        .lean(),
    ]);

    return {
      meta: {
        current: params.current,
        pageSize: params.pageSize,
        pages: Math.ceil(total / params.pageSize),
        total,
        engine: 'mongodb',
      },
      facets: {
        locations: [],
        levels: [],
        skills: [],
      },
      result,
    };
  }

  private async searchCompaniesMongoFallback(params: {
    q?: string;
    current: number;
    pageSize: number;
  }) {
    const filter: Record<string, any> = { isDeleted: { $ne: true } };
    if (params.q) {
      const regex = new RegExp(this.escapeRegex(params.q), 'i');
      filter.$or = [
        { name: regex },
        { address: regex },
        { description: regex },
      ];
    }

    const offset = (params.current - 1) * params.pageSize;
    const [total, result] = await Promise.all([
      this.companyModel.countDocuments(filter),
      this.companyModel
        .find(filter)
        .sort({ updatedAt: -1 })
        .skip(offset)
        .limit(params.pageSize)
        .lean(),
    ]);

    return {
      meta: {
        current: params.current,
        pageSize: params.pageSize,
        pages: Math.ceil(total / params.pageSize),
        total,
        engine: 'mongodb',
      },
      result,
    };
  }

  // ===================== MAPPERS & UTILS =====================

  private toJobSearchDoc(job: any): JobSearchDocument {
    return {
      name: job.name || '',
      skills: Array.isArray(job.skills) ? job.skills : [],
      company: job.company
        ? {
            _id: job.company._id ? String(job.company._id) : '',
            name: job.company.name || '',
            logo: job.company.logo || '',
          }
        : undefined,
      location: job.location ? String(job.location).toUpperCase() : '',
      locationLabel: this.getLocationSearchText(job.location),
      salary: Number(job.salary) || 0,
      quantity: Number(job.quantity) || 0,
      level: job.level ? String(job.level).toUpperCase() : '',
      description: job.description || '',
      descriptionText: this.stripHtml(job.description || ''),
      startDate: job.startDate,
      endDate: job.endDate,
      isActive: Boolean(job.isActive),
      isDeleted: Boolean(job.isDeleted),
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  }

  private fromJobSearchDoc(id: string, doc: JobSearchDocument) {
    const { descriptionText, locationLabel, ...rest } = doc;
    return { _id: id, ...rest };
  }

  private toCompanySearchDoc(company: any): CompanySearchDocument {
    return {
      name: company.name || '',
      address: company.address || '',
      description: company.description || '',
      descriptionText: this.stripHtml(company.description || ''),
      logo: company.logo || '',
      isDeleted: Boolean(company.isDeleted),
      createdAt: company.createdAt,
      updatedAt: company.updatedAt,
    };
  }

  private fromCompanySearchDoc(id: string, doc: CompanySearchDocument) {
    const { descriptionText, ...rest } = doc;
    return { _id: id, ...rest };
  }

  private stripHtml(html: string): string {
    return html
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private normalizeVietnamese(str: string): string {
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  private getLocationSearchText(location?: string): string {
    const code = location ? String(location).toUpperCase() : '';
    switch (code) {
      case 'HANOI':
        return 'Hà Nội Ha Noi HANOI HN';
      case 'HOCHIMINH':
        return 'Hồ Chí Minh Ho Chi Minh Sài Gòn Sai Gon TPHCM HCM HOCHIMINH';
      case 'DANANG':
        return 'Đà Nẵng Da Nang DANANG DN';
      case 'OTHER':
        return 'Khác Others OTHER';
      default:
        return code;
    }
  }

  private extractLocationFromQuery(rawQuery: string): {
    detectedLocations: string[];
    remainingQuery: string;
  } {
    if (!rawQuery.trim()) {
      return { detectedLocations: [], remainingQuery: '' };
    }

    const normalized = this.normalizeVietnamese(rawQuery);
    const detected = new Set<string>();
    let cleaned = normalized;

    const locationPatterns: Array<{ code: string; regex: RegExp }> = [
      {
        code: 'DANANG',
        regex: /\b(da\s*nang|da\s*nag|danag|dn)\b/gi,
      },
      {
        code: 'HANOI',
        regex: /\b(ha\s*noi|hnoi|hn)\b/gi,
      },
      {
        code: 'HOCHIMINH',
        regex: /\b(tp\.?\s*ho\s*chi\s*minh|ho\s*chi\s*minh|tp\.?\s*hcm|tphcm|hcm|sai\s*gon|saigon)\b/gi,
      },
    ];

    for (const { code, regex } of locationPatterns) {
      if (regex.test(cleaned)) {
        detected.add(code);
        cleaned = cleaned.replace(regex, ' ');
      }
    }

    if (detected.size === 0) {
      return { detectedLocations: [], remainingQuery: rawQuery.trim() };
    }

    // Dọn các giới từ thừa còn sót lại sau khi tách địa điểm (vd: "ở đà nẵng", "tại hà nội")
    cleaned = cleaned
      .replace(/\b(o|tai|khu\s*vuc|thanh\s*pho|tp)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return {
      detectedLocations: Array.from(detected),
      remainingQuery: cleaned,
    };
  }
}
