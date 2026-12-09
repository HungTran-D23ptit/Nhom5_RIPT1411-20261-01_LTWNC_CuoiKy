import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useProjectTaskRows } from './useProjectTaskRows';

const { readTasks } = vi.hoisted(() => ({ readTasks: vi.fn() }));
vi.mock('api/board.api', () => ({ getProjectTaskListApi: readTasks }));

function response(id: string, page: number, totalPages: number, groups: { key: string; hasDueDate: boolean; offset: number; count: number }[] = []) {
  return { data: { success: true, data: {
    items: [{ id, title: id }], groups, meta: { page, totalPages, limit: 20, total: totalPages },
  } } };
}

const defaults = { projectId: 'p1', userId: 'u1', enabled: true, revision: 1, mode: 'list', query: '', page: 1, priorities: [] };

describe('useProjectTaskRows', () => {
  beforeEach(() => readTasks.mockReset());

  it('loads the requested List page and preserves its group descriptors', async () => {
    const groups = [{ key: 'TODO', hasDueDate: false, offset: 0, count: 1 }];
    readTasks.mockResolvedValue(response('undated', 2, 3, groups));
    const { result } = renderHook(() => useProjectTaskRows({
      ...defaults, page: 2, query: 'sortBy=assignee&sortDir=desc&groupBy=status&status=TODO&status=REVIEW',
    }));

    await waitFor(() => expect(result.current.list?.items[0].id).toBe('undated'));
    expect(readTasks).toHaveBeenCalledTimes(1);
    const params: URLSearchParams = readTasks.mock.calls[0]?.[1];
    expect(Object.fromEntries(params)).toMatchObject({ view: 'list', page: '2', limit: '20', sortBy: 'assignee', sortDir: 'desc', groupBy: 'status' });
    expect(params.getAll('status')).toEqual(['TODO', 'REVIEW']);
    expect(result.current.list?.groups).toEqual(groups);
  });

  it('reads matches across all pages for Kanban', async () => {
    readTasks.mockResolvedValueOnce(response('first-match', 1, 2)).mockResolvedValueOnce(response('later-match', 2, 2));
    const { result } = renderHook(() => useProjectTaskRows({ ...defaults, mode: 'matches', query: 'q=match' }));
    await waitFor(() => expect(result.current.taskRows?.map(({ id }: { id: string }) => id)).toEqual(['first-match', 'later-match']));
    expect(readTasks.mock.calls.map(([, params]) => params.get('page'))).toEqual(['1', '2']);
    expect(readTasks.mock.calls.every(([, params]) => params.get('q') === 'match')).toBe(true);
  });

  it('discards a late response from another user even when the project and query are unchanged', async () => {
    let resolveOld: (value: ReturnType<typeof response>) => void = () => {};
    readTasks.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }));
    readTasks.mockResolvedValueOnce(response('visible-to-u2', 1, 1));
    const { result, rerender } = renderHook(({ userId }) => useProjectTaskRows({ ...defaults, userId }), { initialProps: { userId: 'u1' } });
    const signal: AbortSignal = readTasks.mock.calls[0]?.[2].signal;
    rerender({ userId: 'u2' });
    expect(signal.aborted).toBe(true);
    await waitFor(() => expect(result.current.list?.items[0].id).toBe('visible-to-u2'));
    await act(async () => resolveOld(response('visible-to-u1', 1, 1)));
    expect(result.current.list?.items[0].id).toBe('visible-to-u2');
  });
});
