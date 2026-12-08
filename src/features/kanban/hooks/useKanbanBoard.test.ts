import { act, renderHook, waitFor } from '@testing-library/react';
import { AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createKanbanColumnApi, getKanbanColumnTasksApi, getProjectKanbanApi, moveKanbanTaskApi, renameKanbanColumnApi,
} from 'api/board.api';
import store from 'states/configureStore';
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

const secondCard = { ...card, id: 'second' };
const thirdCard = { ...card, id: 'third' };
const todo = { ...firstColumn, cards: [card, secondCard, thirdCard], nextCursor: null };
const inProgress = { id: 'progress', name: 'In Progress', statusGroup: 'IN_PROGRESS', taskCount: 0, cards: [], nextCursor: null };
const placementBoard = { ...boardData, columns: [todo, inProgress] };

function startBoard() {
  vi.mocked(getProjectKanbanApi).mockResolvedValue(ok(placementBoard));
  return renderHook(() => useKanbanBoard('pid', true, reloadAccess));
}

describe('Kanban task placement', () => {
  it.each([
    { status: 403 },
    { status: 409, detail: { code: 'TASK_DEPENDENCIES_UNMET' } },
    { status: 409, detail: { code: 'TASK_RESULT_SUBMISSION_REQUIRED' } },
    { status: 409, detail: { code: 'PROJECT_NOT_ACTIVE' } },
  ])('rolls back only the pending placement when rejected with %o', async (error) => {
    let rejectMove!: (error: unknown) => void;
    vi.mocked(moveKanbanTaskApi).mockImplementation(() => new Promise((_, reject) => { rejectMove = reject; }));
    const { result } = startBoard();
    const onError = vi.fn();
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    const task = result.current.boardIssues[1];
    let placement!: Promise<void>;
    act(() => { placement = result.current.placeTask(task, 'progress', null, { onError }); });
    expect(result.current.boardIssues.map(({ id, columnId }) => [id, columnId])).toEqual([
      ['first', 'todo'], ['third', 'todo'], ['second', 'progress'],
    ]);
    expect(result.current.columnMeta.todo?.taskCount).toBe(2);
    expect(result.current.columnMeta.progress?.taskCount).toBe(1);
    await act(async () => { rejectMove(error); await placement; });
    expect(result.current.boardIssues.map(({ id }) => id)).toEqual(['first', 'second', 'third']);
    expect(result.current.columnMeta.todo?.taskCount).toBe(3);
    expect(result.current.columnMeta.progress?.taskCount).toBe(0);
    expect(onError).toHaveBeenCalledWith(error);
    expect(reloadAccess).toHaveBeenCalledTimes(error.status === 403 || error.detail?.code === 'PROJECT_NOT_ACTIVE' ? 1 : 0);
  });

  it('sends an anchor for same-column moves, skips a no-op, and takes the server version', async () => {
    const saved = { ...thirdCard, columnId: 'todo', version: 2, position: -1024 };
    vi.mocked(moveKanbanTaskApi).mockResolvedValue(ok({ success: true, data: saved }));
    const { result } = startBoard();
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    await act(async () => { await result.current.placeTask(result.current.boardIssues[0], 'todo', 'second'); });
    expect(moveKanbanTaskApi).not.toHaveBeenCalled();
    vi.mocked(getProjectKanbanApi).mockResolvedValueOnce(ok({ ...placementBoard, columns: [{ ...todo, cards: [saved, card, secondCard] }, inProgress] }));
    await act(async () => { await result.current.placeTask(result.current.boardIssues[2], 'todo', 'first'); });
    expect(moveKanbanTaskApi).toHaveBeenCalledWith('pid', 'third', { version: 1, targetColumnId: 'todo', beforeTaskId: 'first' }, { signal: expect.any(AbortSignal) });
    expect(result.current.boardIssues.map(({ id, version }) => [id, version])).toEqual([['third', 2], ['first', 1], ['second', 1]]);
    expect(result.current.columnMeta.todo?.taskCount).toBe(3);
  });

  it.each([
    { status: 409, detail: { code: 'TASK_VERSION_CONFLICT' } },
    { status: 409, detail: { code: 'KANBAN_ANCHOR_CONFLICT' } },
    { status: 504 },
  ])('reconciles with the current board without retrying the write after %o', async (error) => {
    const { result } = startBoard();
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    const serverCard = { ...thirdCard, status: 'IN_PROGRESS', columnId: 'progress', version: 2 };
    vi.mocked(moveKanbanTaskApi).mockRejectedValueOnce(error);
    vi.mocked(getProjectKanbanApi).mockResolvedValueOnce(ok({
      ...placementBoard, columns: [{ ...todo, taskCount: 2, cards: [card, secondCard] }, { ...inProgress, taskCount: 1, cards: [serverCard] }],
    }));
    await act(async () => { await result.current.placeTask(result.current.boardIssues[2], 'todo', 'first'); });
    expect(moveKanbanTaskApi).toHaveBeenCalledOnce();
    expect(result.current.boardIssues.find(({ id }) => id === 'third')).toMatchObject({ columnId: 'progress', version: 2 });
  });

  it('keeps the committed move when the follow-up read fails and blocks another write', async () => {
    const { result } = startBoard();
    const onSaved = vi.fn();
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    const saved = { ...secondCard, columnId: 'progress', status: 'IN_PROGRESS', version: 2, position: 1024 };
    vi.mocked(moveKanbanTaskApi).mockResolvedValueOnce(ok(saved));
    vi.mocked(getProjectKanbanApi).mockRejectedValueOnce({ status: 503 });
    await act(async () => { await result.current.placeTask(result.current.boardIssues[1], 'progress', null, { onSaved }); });
    expect(result.current.boardIssues.find(({ id }) => id === saved.id)).toMatchObject({
      columnId: 'progress', status: 'IN_PROGRESS', position: 1024, version: 2,
    });
    expect(result.current.boardStatus).toBe('error');
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ version: 2 }), undefined);
    await act(async () => { await result.current.placeTask(result.current.boardIssues[0], 'progress', null); });
    expect(moveKanbanTaskApi).toHaveBeenCalledOnce();
  });

  it('blocks duplicate drops and ignores a late placement result after switching A → B → A', async () => {
    let finishMove!: (response: AxiosResponse<unknown>) => void;
    vi.mocked(getProjectKanbanApi).mockResolvedValue(ok(placementBoard));
    vi.mocked(moveKanbanTaskApi).mockImplementationOnce(() => new Promise((resolve) => { finishMove = resolve; }));
    const onSaved = vi.fn();
    const { result, rerender } = renderHook(({ projectId }) => useKanbanBoard(projectId, true, reloadAccess), {
      initialProps: { projectId: 'pid' },
    });
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    const task = result.current.boardIssues[1];
    if (!task) throw new Error('The initial board should contain the second card');
    let placement!: Promise<void>;
    act(() => {
      placement = result.current.placeTask(task, 'progress', null, { onSaved });
      void result.current.placeTask(task, 'progress', null, { onSaved });
    });
    expect(moveKanbanTaskApi).toHaveBeenCalledOnce();
    rerender({ projectId: 'other' });
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    rerender({ projectId: 'pid' });
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    await act(async () => {
      finishMove(ok({ ...secondCard, columnId: 'progress', status: 'IN_PROGRESS', version: 2 }));
      await placement;
    });
    expect(onSaved).not.toHaveBeenCalled();
    expect(result.current.boardIssues.find(({ id }) => id === task.id)).toMatchObject({ columnId: 'todo', version: 1 });
  });

  it('syncs Redux normalized state on optimistic move, rolls back on API failure, and supports undo/redo', async () => {
    const { result } = startBoard();
    await waitFor(() => expect(result.current.boardStatus).toBe('success'));
    expect(store.getState().kanban.tasks.entities.second?.columnId).toBe('todo');

    const failError = { status: 500, message: 'Server error' };
    const onError = vi.fn();
    vi.mocked(moveKanbanTaskApi).mockRejectedValueOnce(failError);
    await act(async () => {
      await result.current.placeTask(result.current.boardIssues[1], 'progress', null, { onError });
    });
    expect(onError).toHaveBeenCalledWith(failError);
    expect(store.getState().kanban.tasks.entities.second?.columnId).toBe('todo');
    expect(result.current.canUndo).toBe(false);

    const movedSaved = { ...secondCard, columnId: 'progress', status: 'IN_PROGRESS', version: 2, position: 1024 };
    const boardAfterMove = {
      ...placementBoard,
      columns: [
        { ...todo, taskCount: 2, cards: [card, thirdCard] },
        { ...inProgress, taskCount: 1, cards: [movedSaved] },
      ],
    };
    vi.mocked(moveKanbanTaskApi).mockResolvedValueOnce(ok(movedSaved));
    vi.mocked(getProjectKanbanApi).mockResolvedValueOnce(ok(boardAfterMove));
    await act(async () => {
      await result.current.placeTask(result.current.boardIssues[1], 'progress', null);
    });
    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(false);
    expect(store.getState().kanban.tasks.entities.second?.columnId).toBe('progress');

    const undoneSaved = { ...secondCard, columnId: 'todo', status: 'TODO', version: 3, position: 2048 };
    const boardAfterUndo = {
      ...placementBoard,
      columns: [
        { ...todo, taskCount: 3, cards: [card, undoneSaved, thirdCard] },
        { ...inProgress, taskCount: 0, cards: [] },
      ],
    };
    vi.mocked(moveKanbanTaskApi).mockResolvedValueOnce(ok(undoneSaved));
    vi.mocked(getProjectKanbanApi).mockResolvedValueOnce(ok(boardAfterUndo));
    await act(async () => {
      await result.current.undoMove();
    });
    expect(moveKanbanTaskApi).toHaveBeenLastCalledWith(
      'pid',
      'second',
      { version: 2, targetColumnId: 'todo', beforeTaskId: 'third' },
      { signal: expect.any(AbortSignal) },
    );
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(true);

    const redoneSaved = { ...secondCard, columnId: 'progress', status: 'IN_PROGRESS', version: 4, position: 1024 };
    vi.mocked(moveKanbanTaskApi).mockResolvedValueOnce(ok(redoneSaved));
    vi.mocked(getProjectKanbanApi).mockResolvedValueOnce(ok({
      ...placementBoard,
      columns: [
        { ...todo, taskCount: 2, cards: [card, thirdCard] },
        { ...inProgress, taskCount: 1, cards: [redoneSaved] },
      ],
    }));
    await act(async () => {
      await result.current.redoMove();
    });
    expect(moveKanbanTaskApi).toHaveBeenLastCalledWith(
      'pid',
      'second',
      { version: 3, targetColumnId: 'progress', beforeTaskId: null },
      { signal: expect.any(AbortSignal) },
    );
    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(false);
  });
});
