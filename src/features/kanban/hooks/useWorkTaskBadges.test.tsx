import { renderHook, waitFor } from '@testing-library/react';
import { AxiosHeaders, type AxiosResponse } from 'axios';
import { expect, it, vi } from 'vitest';
import { getProjectAlertsApi } from 'api/board.api';
import { getProjectTimeSummary } from 'api/work';
import { useWorkTaskBadges } from 'app/pages/projects/components/work-task/useWorkTaskBadges';

vi.mock('api/board.api', () => ({ getProjectAlertsApi: vi.fn() }));
vi.mock('api/work', () => ({ getProjectTimeSummary: vi.fn() }));

const ok = <T,>(data: T): AxiosResponse<T> => ({
  data, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() },
});

it('uses blocked alerts across pages and skips the timer summary after a missing route', async () => {
  vi.mocked(getProjectTimeSummary).mockRejectedValue({ statusCode: 404, message: 'Cannot GET /work/projects/alpha/time-entries/summary' });
  vi.mocked(getProjectAlertsApi)
    .mockResolvedValueOnce(ok({ items: [{ taskId: 'one', blockedByTaskIds: ['another'] }], meta: { page: 1, totalPages: 2 } }))
    .mockResolvedValueOnce(ok({ items: [{ taskId: 'two', blockedByTaskIds: ['another'] }], meta: { page: 2, totalPages: 2 } }))
    .mockResolvedValueOnce(ok({ items: [], meta: { page: 1, totalPages: 0 } }));

  const { result, rerender } = renderHook((revision) => useWorkTaskBadges('alpha', revision), { initialProps: 1 });
  await waitFor(() => expect(result.current.size).toBe(2));
  expect(result.current.get('two')).toEqual({ blocked: true, blockingTaskIds: ['another'] });
  expect(getProjectAlertsApi).toHaveBeenLastCalledWith('alpha', { type: 'BLOCKED', page: 2, limit: 100 }, { signal: expect.any(AbortSignal) });

  rerender(2);
  await waitFor(() => expect(result.current.size).toBe(0));
  expect(getProjectTimeSummary).toHaveBeenCalledTimes(1);
});
