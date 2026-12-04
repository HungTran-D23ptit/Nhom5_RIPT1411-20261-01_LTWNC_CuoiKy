import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage, isAbortError, type Paginated, type PageMeta, type PageParams } from '../types/api';

export interface UsePaginatedQueryOptions<TParams extends object> {
  params: TParams;
  initialPage?: number;
  limit?: number;
  enabled?: boolean;
}

export interface PaginatedQueryState<T> {
  items: T[];
  meta: PageMeta;
  page: number;
  isLoading: boolean;
  error: string | null;
  isEmpty: boolean;
  setPage: (page: number) => void;
  refetch: () => void;
}

/**
 * Generic list loader for every `{ items, meta }` endpoint.
 * Changing `params` (compared by value) resets to page 1; stale responses are aborted.
 */
export function usePaginatedQuery<T, TParams extends object = Record<string, never>>(
  fetcher: (params: TParams & PageParams, signal: AbortSignal) => Promise<Paginated<T>>,
  { params, initialPage = 1, limit = 20, enabled = true }: UsePaginatedQueryOptions<TParams>,
): PaginatedQueryState<T> {
  const paramsKey = JSON.stringify(params);
  const [pageState, setPageState] = useState({ key: paramsKey, page: initialPage });
  const page = pageState.key === paramsKey ? pageState.page : 1;
  const setPage = useCallback((next: number) => setPageState({ key: paramsKey, page: Math.max(1, next) }), [paramsKey]);

  const [data, setData] = useState<Paginated<T> | null>(null);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    fetcherRef
      .current({ ...paramsRef.current, page, limit }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (!result?.meta || typeof result.meta.totalPages !== 'number') {
          setError('Phản hồi danh sách không hợp lệ');
          return;
        }
        setData(result);
        if (result.meta.totalPages > 0 && page > result.meta.totalPages) {
          setPageState({ key: paramsKey, page: result.meta.totalPages });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [enabled, page, limit, paramsKey, reloadKey]);

  const refetch = useCallback(() => setReloadKey((key) => key + 1), []);

  const items = data?.items ?? [];
  return {
    items,
    meta: data?.meta ?? { total: 0, page, limit, totalPages: 0 },
    page,
    isLoading,
    error,
    isEmpty: !isLoading && !error && items.length === 0,
    setPage,
    refetch,
  };
}
