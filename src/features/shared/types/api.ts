/** Mirrors `PaginationMeta` / `Paginated<TItem>` in board-service `common/interfaces/api-response.interface.ts`. */
export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export type PageParams = Pick<PageMeta, 'page' | 'limit'>;

/** Unified error body produced by every NestJS service's exception filter. */
export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error?: string;
  timestamp?: string;
  path?: string;
  method?: string;
}

export type Fetcher<TParams, TResult> = (params: TParams, signal: AbortSignal) => Promise<TResult>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/**
 * Services now return `{ success, message, data }`. Older responses are the payload itself.
 * A successful envelope is unwrapped once; anything else is left unchanged.
 */
export function unwrapData<T>(body: T): T;
export function unwrapData<T>(body: unknown): T;
export function unwrapData(body: unknown): unknown {
  if (isRecord(body) && body.success === true && 'data' in body) return body.data;
  return body;
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!isRecord(value) || typeof value.statusCode !== 'number') return false;
  const { message } = value;
  return typeof message === 'string' || (Array.isArray(message) && message.every((m) => typeof m === 'string'));
}

export function isPaginated<T>(value: unknown, isItem: (item: unknown) => item is T): value is Paginated<T> {
  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.meta)) return false;
  return typeof value.meta.total === 'number' && value.items.every(isItem);
}

/** `utils/axios` rejects with the BE body when available, otherwise with the raw axios/network error. */
export function getErrorStatus(error: unknown): number | null {
  if (isApiErrorBody(error)) return error.statusCode;
  if (isRecord(error) && typeof error.status === 'number') return error.status;
  if (isRecord(error) && isRecord(error.response) && typeof error.response.status === 'number') {
    return error.response.status;
  }
  return null;
}

export function getErrorMessage(error: unknown, fallback = 'Đã có lỗi xảy ra, vui lòng thử lại'): string {
  if (isApiErrorBody(error)) {
    return Array.isArray(error.message) ? error.message.join(', ') : error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function isAbortError(error: unknown): boolean {
  return isRecord(error) && (error.name === 'CanceledError' || error.name === 'AbortError' || error.code === 'ERR_CANCELED');
}

export const emptyPage = <T,>(limit = 20): Paginated<T> => ({
  items: [],
  meta: { total: 0, page: 1, limit, totalPages: 0 },
});
