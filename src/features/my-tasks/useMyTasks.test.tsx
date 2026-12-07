import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { taskCalendarDay } from 'src/features/kanban/constants';
import { myTasksApiQuery, readMyTasksFilters } from './myTasksQuery';
import { useMyTasks } from './useMyTasks';

const { loadGlobal, loadProject } = vi.hoisted(() => ({ loadGlobal: vi.fn(), loadProject: vi.fn() }));
vi.mock('api/board.api', () => ({ getMyTasksApi: loadGlobal, getProjectMyTasksApi: loadProject }));

const task = (id: string, dueDate: string | null, projectId = 'p1') => ({ id, dueDate, projectId });
type Row = ReturnType<typeof task>;
const response = (params: URLSearchParams, total: number, items: Row[] = [], totalTasks = total) => {
  const page = Number(params.get('page'));
  const limit = Number(params.get('limit'));
  return { data: { success: true, data: {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    stats: { totalTasks, overdueTasks: 0, completionRate: 0, tasksByStatus: { todo: totalTasks, inProgress: 0, review: 0, done: 0 } },
  } } };
};
const initial = { userId: 'alice', scopeProjectId: '', filterProjectId: '', query: 'sortDir=asc', page: 1, undated: false, revision: '0' };

beforeEach(() => vi.resetAllMocks());

describe('My Tasks filters', () => {
  it('serializes repeated parameters and uses the Vietnamese calendar for the seven-day range', () => {
    const filters = readMyTasksFilters(new URLSearchParams('q=%20TASK%20&project=p1&status=TODO&status=REVIEW&labelId=a&labelId=b&due=week&sortDir=desc'));
    const today = taskCalendarDay(new Date('2026-12-31T17:00:00.000Z'));
    const query = new URLSearchParams(myTasksApiQuery(filters, today));
    expect(query.get('q')).toBe('TASK');
    expect(query.getAll('status')).toEqual(['REVIEW', 'TODO']);
    expect(query.getAll('labelId')).toEqual(['a', 'b']);
    expect(query.get('dueFrom')).toBe('2027-01-01');
    expect(query.get('dueTo')).toBe('2027-01-07');
    expect(query.get('sortDir')).toBe('desc');
    expect(query.has('project')).toBe(false);
  });
});

describe('My Tasks requests', () => {
  it('uses global stats while applying a project filter, then uses project stats in the project scope', async () => {
    loadGlobal.mockImplementation(async (params) => response(params, 5));
    loadProject.mockImplementation(async (_projectId, params) => response(params, 1, [task('T1', null)], 2));
    const { result, rerender } = renderHook(useMyTasks, { initialProps: { ...initial, filterProjectId: 'p1' } });

    await waitFor(() => expect(result.current.stats?.totalTasks).toBe(5));
    expect(result.current.list?.meta.total).toBe(1);
    expect(loadGlobal.mock.lastCall?.[0].toString()).toBe('page=1&limit=1');
    expect(loadProject).toHaveBeenCalledWith('p1', expect.any(URLSearchParams), expect.any(Object));

    rerender({ ...initial, scopeProjectId: 'p1' });
    await waitFor(() => expect(result.current.stats?.totalTasks).toBe(2));
    expect(loadGlobal).toHaveBeenCalledTimes(1);
  });

  it('reads all matching pages only for undated tasks and reuses the filtered rows for paging', async () => {
    loadProject.mockImplementation(async (_projectId, params: URLSearchParams) => {
      const page = Number(params.get('page'));
      return response(params, 201, page === 1 ? [task('dated', '2027-01-04T10:30Z')]
        : page === 2 ? Array.from({ length: 20 }, (_, index) => task(`undated-${index}`, null)) : [task('last', null)]);
    });
    const props = { ...initial, scopeProjectId: 'p1', query: 'q=TASK&status=TODO&sortDir=desc', undated: true };
    const { result, rerender } = renderHook(useMyTasks, { initialProps: props });

    await waitFor(() => expect(result.current.list?.meta.total).toBe(21));
    expect(result.current.stats?.totalTasks).toBe(201);
    expect(loadProject.mock.calls.map(([, params]) => params.toString())).toEqual([1, 2, 3].map((page) =>
      `q=TASK&status=TODO&sortDir=desc&page=${page}&limit=100`));
    rerender({ ...props, page: 2 });
    expect(result.current.list?.items.map(({ id }: Row) => id)).toEqual(['last']);
    expect(loadProject).toHaveBeenCalledTimes(3);
  });

  it('hides data and ignores late responses when the account changes', async () => {
    let finishOldRead: (payload: unknown) => void = () => undefined;
    loadGlobal.mockImplementationOnce(() => new Promise((resolve) => { finishOldRead = resolve; }));
    loadGlobal.mockImplementationOnce(async (params) => response(params, 1, [task('new', null)]));
    const { result, rerender } = renderHook(useMyTasks, { initialProps: initial });
    const [oldParams, config] = loadGlobal.mock.lastCall ?? [];

    rerender({ ...initial, userId: 'bob' });
    expect(config.signal.aborted).toBe(true);
    expect(result.current.list).toBeUndefined();
    finishOldRead(response(oldParams, 1, [task('old', null)]));
    await waitFor(() => expect(result.current.list?.items.map(({ id }: Row) => id)).toEqual(['new']));
  });
});
