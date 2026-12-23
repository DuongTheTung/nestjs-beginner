export interface SearchJobsQuery {
  q?: string;
  skills?: string[];
  location?: string[];
  level?: string[];
  minSalary?: number;
  maxSalary?: number;
  isActive?: boolean;
  current?: number;
  pageSize?: number;
  sort?: string;
}

export interface SearchCompaniesQuery {
  q?: string;
  current?: number;
  pageSize?: number;
  sort?: string;
}

export interface JobSearchDocument {
  name: string;
  skills: string[];
  company?: {
    _id: string;
    name: string;
    logo?: string;
  };
  location: string;
  locationLabel: string;
  salary: number;
  quantity: number;
  level: string;
  description: string;
  descriptionText: string;
  startDate?: string | Date;
  endDate?: string | Date;
  isActive: boolean;
  isDeleted: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface CompanySearchDocument {
  name: string;
  address: string;
  description: string;
  descriptionText: string;
  logo: string;
  isDeleted: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface ChatbotSearchParams {
  query: string;
  minSalary?: number;
  maxSalary?: number;
  location?: string | null;
  jobLimit?: number;
  companyLimit?: number;
}
