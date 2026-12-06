import { useEffect, useState } from 'react';
import { getProjectAlertsApi } from 'api/board.api';
import { errorStatus } from 'src/features/kanban/errors';
import { isAbortError, unwrapData } from 'src/features/shared/types/api';
import type { AlertsPage, AlertType } from '../types';
import { mergeAlerts } from '../utils';

const PAGE_SIZE = 5;

export function useAlertGroup(projectId: string, type: AlertType, refreshKey: number, enabled = true) {
  const scope = `${projectId}:${type}`;
  const generation = `${scope}:${refreshKey}`;
  const [requested, setRequested] = useState({ generation, page: 1, attempt: 0 });
  const { page, attempt } = requested.generation === generation ? requested : { page: 1, attempt: 0 };
  const [settled, setSettled] = useState<{
    scope: string;
    generation: string;
    page: number;
    attempt: number;
    data: AlertsPage | null;
    error: unknown;
  } | null>(null);

  useEffect(() => {
    if (!enabled || !projectId) return;
    const controller = new AbortController();
    const request = { scope, generation, page, attempt };
    getProjectAlertsApi(projectId, { type, page, limit: PAGE_SIZE }, { signal: controller.signal })
      .then(({ data: body }) => {
        if (controller.signal.aborted) return;
        const data = unwrapData<AlertsPage>(body);
        if (!Array.isArray(data?.items) || !data.counts || !data.meta) throw new Error('Invalid alerts response');
        setSettled((previous) => ({
          ...request,
          data: {
            ...data,
            items: mergeAlerts(page > 1 && previous?.generation === generation ? previous.data?.items ?? [] : [], data.items),
          },
          error: null,
        }));
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        setSettled((previous) => ({
          ...request,
          data: previous?.scope === scope && errorStatus(error) !== 403 ? previous.data : null,
          error,
        }));
      });
    return () => controller.abort();
  }, [projectId, type, scope, generation, enabled, page, attempt]);

  const current = enabled && settled?.scope === scope ? settled : null;
  const isLoading = enabled && (current?.generation !== generation || current.page !== page || current.attempt !== attempt);
  const data = current?.data;
  const error = isLoading ? null : current?.error ?? null;
  const hasNext = data && (data.meta.hasNextPage ?? data.meta.page < data.meta.totalPages);

  return {
    type,
    data,
    count: data ? data.counts[type] ?? 0 : undefined,
    error,
    isLoading,
    isLoadingMore: isLoading && page > 1,
    refresh: () => setRequested({ generation, page, attempt: attempt + 1 }),
    loadMore: hasNext && !error && data
      ? () => setRequested({ generation, page: data.meta.page + 1, attempt: 0 })
      : undefined,
  };
}

export type AlertGroup = ReturnType<typeof useAlertGroup>;
