import { describe, expect, it } from 'vitest';
import kanbanReducer, {
  commitTaskMove,
  hydrateBoard,
  makeSelectColumnTasks,
  moveTaskOptimistic,
  popRedoEntry,
  popUndoEntry,
  rollbackTaskMove,
  selectAllColumns,
  selectCanRedo,
  selectCanUndo,
  selectKanbanCounts,
  selectTaskById,
  selectTasksByColumnMap,
  type KanbanTaskEntity,
} from './index';

const columns = [
  { id: 'col-todo', title: 'To Do', statusGroup: 'TODO' as const, order: 0 },
  { id: 'col-prog', title: 'In Progress', statusGroup: 'IN_PROGRESS' as const, order: 1 },
  { id: 'col-done', title: 'Done', statusGroup: 'DONE' as const, order: 2 },
];

const tasks: KanbanTaskEntity[] = [
  { id: 't1', key: 'WK-1', title: 'Task 1', columnId: 'col-todo', status: 'TODO', version: 1, position: 1000 },
  { id: 't2', key: 'WK-2', title: 'Task 2', columnId: 'col-todo', status: 'TODO', version: 1, position: 2000 },
  { id: 't3', key: 'WK-3', title: 'Task 3', columnId: 'col-prog', status: 'IN_PROGRESS', version: 1, position: 1000 },
];

function createHydratedState() {
  return kanbanReducer(
    undefined,
    hydrateBoard({
      projectId: 'p1',
      boardVersion: 3,
      columns,
      tasks,
      columnMeta: {
        'col-todo': { taskCount: 2, nextCursor: null, loadingMore: false, error: null },
        'col-prog': { taskCount: 1, nextCursor: null, loadingMore: false, error: null },
        'col-done': { taskCount: 0, nextCursor: null, loadingMore: false, error: null },
      },
      unmappedTaskCount: 0,
    }),
  );
}

describe('kanbanSlice normalized state, drag-and-drop reducer, memoized selectors & undo/redo', () => {
  it('normalizes columns and tasks using createEntityAdapter', () => {
    const state = createHydratedState();
    const root = { kanban: state };
    expect(selectAllColumns(root).map((c) => c.id)).toEqual(['col-todo', 'col-prog', 'col-done']);
    expect(selectTaskById(root, 't2')?.title).toBe('Task 2');
    expect(state.columnTaskOrder['col-todo']).toEqual(['t1', 't2']);
    expect(state.columnTaskOrder['col-prog']).toEqual(['t3']);
  });

  it('memoizes derived selectors with createSelector', () => {
    const state = createHydratedState();
    const root1 = { kanban: state };
    const root2 = { kanban: state };
    const map1 = selectTasksByColumnMap(root1);
    const map2 = selectTasksByColumnMap(root2);
    expect(map1).toBe(map2);

    const counts1 = selectKanbanCounts(root1);
    const counts2 = selectKanbanCounts(root2);
    expect(counts1).toBe(counts2);
    expect(counts1).toEqual({ total: 3, done: 0, byColumn: { 'col-todo': 2, 'col-prog': 1, 'col-done': 0 } });

    const selectTodoTasks = makeSelectColumnTasks('col-todo');
    const todo1 = selectTodoTasks(root1);
    const todo2 = selectTodoTasks(root2);
    expect(todo1).toBe(todo2);
    expect(todo1.map((t) => t.id)).toEqual(['t1', 't2']);
  });

  it('moves a card across columns optimistically and updates counts and status', () => {
    const initial = createHydratedState();
    const moved = kanbanReducer(
      initial,
      moveTaskOptimistic({ taskId: 't1', targetColumnId: 'col-prog', beforeTaskId: 't3' }),
    );
    expect(moved.columnTaskOrder['col-todo']).toEqual(['t2']);
    expect(moved.columnTaskOrder['col-prog']).toEqual(['t1', 't3']);
    expect(moved.tasks.entities.t1?.columnId).toBe('col-prog');
    expect(moved.tasks.entities.t1?.status).toBe('IN_PROGRESS');
    expect(selectKanbanCounts({ kanban: moved }).byColumn).toEqual({ 'col-todo': 1, 'col-prog': 2, 'col-done': 0 });
    expect(moved.optimisticSnapshot?.taskId).toBe('t1');
  });

  it('reorders a card within the same column without altering column counts', () => {
    const initial = createHydratedState();
    const reordered = kanbanReducer(
      initial,
      moveTaskOptimistic({ taskId: 't2', targetColumnId: 'col-todo', beforeTaskId: 't1' }),
    );
    expect(reordered.columnTaskOrder['col-todo']).toEqual(['t2', 't1']);
    expect(selectKanbanCounts({ kanban: reordered }).byColumn['col-todo']).toBe(2);
  });

  it('rolls back optimistic move completely when the API fails', () => {
    const initial = createHydratedState();
    const optimistic = kanbanReducer(
      initial,
      moveTaskOptimistic({ taskId: 't1', targetColumnId: 'col-done', beforeTaskId: null }),
    );
    expect(optimistic.columnTaskOrder['col-done']).toEqual(['t1']);
    expect(optimistic.tasks.entities.t1?.columnId).toBe('col-done');

    const rolledBack = kanbanReducer(optimistic, rollbackTaskMove());
    expect(rolledBack.columnTaskOrder['col-todo']).toEqual(['t1', 't2']);
    expect(rolledBack.columnTaskOrder['col-done']).toEqual([]);
    expect(rolledBack.tasks.entities.t1?.columnId).toBe('col-todo');
    expect(rolledBack.tasks.entities.t1?.status).toBe('TODO');
    expect(selectKanbanCounts({ kanban: rolledBack }).byColumn).toEqual({ 'col-todo': 2, 'col-prog': 1, 'col-done': 0 });
    expect(rolledBack.optimisticSnapshot).toBeNull();
  });

  it('tracks undo and redo history entries across committed moves', () => {
    let state = createHydratedState();
    expect(selectCanUndo({ kanban: state })).toBe(false);
    expect(selectCanRedo({ kanban: state })).toBe(false);

    state = kanbanReducer(
      state,
      moveTaskOptimistic({ taskId: 't1', targetColumnId: 'col-prog', beforeTaskId: 't3' }),
    );
    state = kanbanReducer(
      state,
      commitTaskMove({
        task: { ...tasks[0], columnId: 'col-prog', status: 'IN_PROGRESS', version: 2 },
        recordHistory: true,
      }),
    );

    expect(selectCanUndo({ kanban: state })).toBe(true);
    expect(selectCanRedo({ kanban: state })).toBe(false);
    expect(state.history.past[0]).toEqual({
      taskId: 't1',
      fromColumnId: 'col-todo',
      fromBeforeTaskId: 't2',
      toColumnId: 'col-prog',
      toBeforeTaskId: 't3',
    });

    state = kanbanReducer(state, popUndoEntry());
    expect(selectCanUndo({ kanban: state })).toBe(false);
    expect(selectCanRedo({ kanban: state })).toBe(true);

    state = kanbanReducer(state, popRedoEntry());
    expect(selectCanUndo({ kanban: state })).toBe(true);
    expect(selectCanRedo({ kanban: state })).toBe(false);
  });
});
