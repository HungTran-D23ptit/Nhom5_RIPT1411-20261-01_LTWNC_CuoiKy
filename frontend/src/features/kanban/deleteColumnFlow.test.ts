import { describe, expect, it, vi } from 'vitest';
import { deleteColumnWithMove } from './deleteColumnFlow';
import type { KanbanColumn } from './types';

const source: KanbanColumn = { id: 'old', name: 'Cột cũ', statusGroup: 'TODO' };
const destination: KanbanColumn = { id: 'target', name: 'Cột đích', statusGroup: 'TODO' };
const board = (boardVersion: number, taskCount: number) => ({
  data: { success: true as const, data: { boardVersion, columns: [{ ...source, taskCount }, destination] } },
});
const firstPage = { data: { cards: [{ id: 'a', version: 2 }], nextCursor: 'page-2' } };
const secondPage = { data: { cards: [{ id: 'b', version: 3 }], nextCursor: null } };

function setup() {
  const api = {
    getBoard: vi.fn().mockResolvedValueOnce(board(1, 2)).mockResolvedValue(board(5, 0)),
    getColumnTasks: vi.fn().mockResolvedValueOnce(firstPage).mockResolvedValue(secondPage),
    moveTask: vi.fn().mockResolvedValue({}),
    deleteColumn: vi.fn().mockResolvedValue(undefined),
  };
  return { projectId: 'pid', columnId: source.id, targetColumnId: destination.id, api };
}

describe('deleting Kanban columns', () => {
  it('collects every page, appends tasks sequentially, and deletes with the latest board version', async () => {
    const options = setup();
    const { api } = options;
    let finishFirstMove!: () => void;
    api.moveTask.mockImplementationOnce(() => new Promise<void>((resolve) => { finishFirstMove = resolve; }));
    const progress = vi.fn();
    const deletion = deleteColumnWithMove({ ...options, onProgress: progress });
    await vi.waitFor(() => expect(api.moveTask).toHaveBeenCalledTimes(1));
    expect(api.getColumnTasks).toHaveBeenNthCalledWith(2, 'pid', 'old', { limit: 100, cursor: 'page-2' }, {});
    expect(api.moveTask).toHaveBeenNthCalledWith(1, 'pid', 'a', { version: 2, targetColumnId: 'target', beforeTaskId: null }, {});
    finishFirstMove();
    await expect(deletion).resolves.toEqual({ ok: true, moved: 2 });
    expect(api.moveTask).toHaveBeenNthCalledWith(2, 'pid', 'b', { version: 3, targetColumnId: 'target', beforeTaskId: null }, {});
    expect(api.deleteColumn).toHaveBeenCalledWith('pid', 'old', 5, {});
    expect(progress.mock.calls).toEqual([[0, 2], [1, 2], [2, 2]]);
  });

  it('keeps the source column when a placement conflicts', async () => {
    const options = setup();
    const conflict = { code: 'TASK_VERSION_CONFLICT', statusCode: 409 };
    options.api.moveTask.mockResolvedValueOnce({}).mockRejectedValueOnce(conflict);
    await expect(deleteColumnWithMove(options)).resolves.toMatchObject({
      ok: false, moved: 1, failed: [{ card: { id: 'b' }, error: conflict }],
    });
    expect(options.api.deleteColumn).not.toHaveBeenCalled();
  });

  it('rechecks the column for tasks created during the move', async () => {
    const options = setup();
    options.api.getBoard.mockResolvedValue(board(3, 1));
    await expect(deleteColumnWithMove(options)).resolves.toEqual({ ok: false, moved: 2, remaining: 1 });
    expect(options.api.deleteColumn).not.toHaveBeenCalled();
  });

  it('retries one DELETE conflict with the newest version', async () => {
    const options = setup();
    options.api.getBoard.mockResolvedValueOnce(board(6, 0)).mockResolvedValueOnce(board(7, 0));
    options.api.deleteColumn.mockRejectedValueOnce({ statusCode: 409, code: 'KANBAN_VERSION_CONFLICT' });
    await expect(deleteColumnWithMove(options)).resolves.toEqual({ ok: true, moved: 2 });
    expect(options.api.deleteColumn.mock.calls.map((args) => args[2])).toEqual([6, 7]);
  });

  it('requires a fresh confirmation when a previously empty source receives a task', async () => {
    const options = setup();
    await expect(deleteColumnWithMove({ ...options, targetColumnId: undefined })).resolves.toMatchObject({ ok: false, moved: 0, remaining: 2 });
    expect(options.api.moveTask).not.toHaveBeenCalled();
    expect(options.api.deleteColumn).not.toHaveBeenCalled();
  });

  it('rejects any destination from a different status group before moving tasks', async () => {
    const options = setup();
    options.api.getBoard.mockReset().mockResolvedValue({
      data: { boardVersion: 1, columns: [source, { ...destination, id: 'other' }, { ...destination, statusGroup: 'DONE' }] },
    });
    await expect(deleteColumnWithMove(options)).rejects.toMatchObject({ detail: { code: 'KANBAN_COLUMN_NOT_FOUND' } });
    expect(options.api.getColumnTasks).not.toHaveBeenCalled();
  });
});
