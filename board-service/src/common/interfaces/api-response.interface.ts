export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string;
  timestamp: string;
  path: string;
  method: string;
  code?: string;
  currentVersion?: number;
  blockers?: unknown[];
  blockedByTaskIds?: string[];
  completedDependentTaskIds?: string[];
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Paginated<TItem> {
  items: TItem[];
  meta: PaginationMeta;
}

export type PageRequest = Pick<PaginationMeta, 'page' | 'limit'>;
