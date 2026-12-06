import { act, renderHook, waitFor } from '@testing-library/react';
import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createKanbanColumnApi, getKanbanColumnTasksApi, getProjectKanbanApi, renameKanbanColumnApi,
} from 'api/board.api';
import { useKanbanBoard } from './useKanbanBoard';

vi.mock('api/board.api', () => ({
  getProjectKanbanApi: vi.fn(),
  getKanbanColumnTasksApi: vi.fn(),
  createKanbanColumnApi: vi.fn(),
  renameKanbanColumnApi: vi.fn(),
  reorderKanbanColumnsApi: vi.fn(),
  moveKanbanTaskApi: vi.fn(),
  deleteKanbanColumnApi: vi.fn(),
}));

const reloadAccess = vi.fn();
const card = { id: 'first', code: 'WK-1', title: 'First', status: 'TODO', version: 1 };
const firstColumn = { id: 'todo', name: 'To Do', statusGroup: 'TODO', taskCount: 3, cards: [card], nextCursor: 'cursor' };
const boardData = { projectId: 'pid', boardVersion: 1, columns: [firstColumn], unmappedTaskCount: 1 };
const ok = <T>(data: T): AxiosResponse<T> => ({
  data, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() },
});

afterEach(() => vi.resetAllMocks());

describe('Kanban board state', () => {
  it('keeps server totals and appends only new cards in server order', async () => {
    vi.mocked(getProjectKanbanApi).mockResolvedValue(ok({ success: true, data: boardData }));
    vi.mocked(getKanbanColumnTasksApi).mockResolvedValue(ok({
      cards: [card, { ...card, id: 'third' }, { ...card, id: 'second' }], nextCursor: null,
    }));
    const { result } = renderHook(() => useKanbanBoard('pid', true, reloadAccess));
    expect(result.current.boardStatus).toBe('loading');
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    expect(result.current.columnMeta.todo?.taskCount).toBe(3);
    expect(result.current.unmappedTaskCount).toBe(1);
    await act(async () => { await result.current.loadMoreColumn('todo'); });
    expect(result.current.boardIssues.map(({ id }) => id)).toEqual(['first', 'third', 'second']);
    expect(result.current.columnMeta.todo?.nextCursor).toBeNull();
  });

  it('ignores a late response from the previous project', async () => {
    let finishFirst!: (response: AxiosResponse<typeof boardData>) => void;
    vi.mocked(getProjectKanbanApi)
      .mockImplementationOnce(() => new Promise((resolve) => { finishFirst = resolve; }))
      .mockResolvedValueOnce(ok({ ...boardData, projectId: 'new', columns: [{ ...firstColumn, name: 'New project' }] }));
    const { result, rerender } = renderHook(({ pid }) => useKanbanBoard(pid, true, reloadAccess), { initialProps: { pid: 'old' } });
    rerender({ pid: 'new' });
    await waitFor(() => expect(result.current.columns[0]?.title).toBe('New project'));
    await act(async () => { finishFirst(ok(boardData)); });
    expect(result.current.columns[0]?.title).toBe('New project');
  });

  it('uses the version from a prior write and reloads after a version conflict', async () => {
    vi.mocked(getProjectKanbanApi).mockResolvedValue(ok(boardData));
    vi.mocked(createKanbanColumnApi).mockResolvedValue(ok({
      column: { id: 'extra', name: 'New', statusGroup: 'TODO' }, boardVersion: 2,
    }));
    vi.mocked(renameKanbanColumnApi).mockRejectedValue({ statusCode: 409, code: 'KANBAN_VERSION_CONFLICT' });
    const { result } = renderHook(() => useKanbanBoard('pid', true, reloadAccess));
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    await act(async () => { await result.current.createColumn('New', 'TODO'); });
    expect(result.current.columns.map(({ id }) => id)).toEqual(['todo', 'extra']);
    await act(async () => {
      await expect(result.current.renameColumn('todo', 'Renamed')).rejects.toMatchObject({ code: 'KANBAN_VERSION_CONFLICT' });
    });
    expect(renameKanbanColumnApi).toHaveBeenCalledWith('pid', 'todo', { name: 'Renamed', boardVersion: 2 }, expect.any(Object));
    expect(result.current.columns[0]?.title).toBe('To Do');
    expect(getProjectKanbanApi).toHaveBeenCalledTimes(2);
  });
});
