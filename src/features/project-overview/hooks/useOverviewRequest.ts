import { useCallback, useEffect, useState } from 'react';
import { errorStatus } from 'src/features/kanban/errors';
import { isAbortError } from 'src/features/shared/types/api';

type Load<T> = (signal: AbortSignal) => Promise<T>;

export function useOverviewRequest<T>(load: Load<T> | null, refreshKey = 0) {
  const [revision, setRevision] = useState(0);
  const [settled, setSettled] = useState<{
    load: Load<T>;
    refreshKey: number;
    revision: number;
    data: T | null;
    error: unknown;
  } | null>(null);
  const reload = useCallback(() => setRevision((previous) => previous + 1), []);

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    const request = { load, refreshKey, revision };
    load(controller.signal).then((data) => {
      if (!controller.signal.aborted) setSettled({ ...request, data, error: null });
    }).catch((error: unknown) => {
      if (controller.signal.aborted || isAbortError(error)) return;
      setSettled((previous) => ({
        ...request,
        error,
        data: previous?.load === load && errorStatus(error) !== 403 ? previous.data : null,
      }));
    });
    return () => controller.abort();
  }, [load, refreshKey, revision]);

  const current = settled?.load === load ? settled : null;
  const isLoading = Boolean(load) && (current?.refreshKey !== refreshKey || current.revision !== revision);
  return { data: current?.data ?? null, error: isLoading ? null : current?.error ?? null, isLoading, reload };
}
