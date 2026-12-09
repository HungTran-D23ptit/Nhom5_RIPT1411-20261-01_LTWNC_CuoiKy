import {
  createEntityAdapter,
  createSelector,
  createSlice,
  type EntityState,
  type PayloadAction,
} from '@reduxjs/toolkit';
import type { BoardColumn, StatusGroup } from 'src/features/kanban/types';

export interface KanbanTaskEntity {
  id: string;
  key?: string;
  code?: string;
  title: string;
  columnId: string | null;
  status: StatusGroup | string;
  priority?: string;
  position?: number;
  version?: number;
  dueDate?: string;
  startDate?: string;
  assigneeId?: string | null;
  assigneeIds?: string[];
  labelIds?: string[];
  labels?: string[];
  labelItems?: Array<{ id: string; name: string; color: string; unresolved?: boolean }>;
  [key: string]: unknown;
}

export interface MoveHistoryEntry {
  taskId: string;
  fromColumnId: string;
  fromBeforeTaskId: string | null;
  toColumnId: string;
  toBeforeTaskId: string | null;
}

export interface OptimisticMoveSnapshot {
  taskId: string;
  previousTask: KanbanTaskEntity;
  previousOrder: Record<string, string[]>;
  recordedHistory: boolean;
}

export interface KanbanState {
  projectId: string;
  boardVersion: number;
  columns: EntityState<BoardColumn, string>;
  tasks: EntityState<KanbanTaskEntity, string>;
  columnTaskOrder: Record<string, string[]>;
  optimisticSnapshot: OptimisticMoveSnapshot | null;
  history: {
    past: MoveHistoryEntry[];
    future: MoveHistoryEntry[];
  };
}

const MAX_HISTORY = 50;

export const columnsAdapter = createEntityAdapter<BoardColumn>();
export const tasksAdapter = createEntityAdapter<KanbanTaskEntity>();

function buildColumnTaskOrder(
  columns: BoardColumn[],
  tasks: KanbanTaskEntity[],
): Record<string, string[]> {
  const order: Record<string, string[]> = {};
  for (const col of columns) {
    order[col.id] = [];
  }
  for (const task of tasks) {
    if (!task.columnId) continue;
    if (!order[task.columnId]) order[task.columnId] = [];
    order[task.columnId].push(task.id);
  }
  return order;
}

function cloneOrder(order: Record<string, string[]>): Record<string, string[]> {
  const copy: Record<string, string[]> = {};
  for (const [colId, ids] of Object.entries(order)) {
    copy[colId] = [...ids];
  }
  return copy;
}

function insertTaskInOrder(
  order: Record<string, string[]>,
  taskId: string,
  targetColumnId: string,
  beforeTaskId: string | null,
): Record<string, string[]> {
  const next = cloneOrder(order);
  for (const colId of Object.keys(next)) {
    next[colId] = next[colId].filter((id) => id !== taskId);
  }
  const dest = next[targetColumnId] ? [...next[targetColumnId]] : [];
  const anchorIndex = beforeTaskId ? dest.indexOf(beforeTaskId) : -1;
  if (anchorIndex >= 0) {
    dest.splice(anchorIndex, 0, taskId);
  } else {
    dest.push(taskId);
  }
  next[targetColumnId] = dest;
  return next;
}

function findNextTaskId(order: Record<string, string[]>, columnId: string, taskId: string): string | null {
  const list = order[columnId] ?? [];
  const index = list.indexOf(taskId);
  if (index < 0 || index + 1 >= list.length) return null;
  return list[index + 1];
}

const initialState: KanbanState = {
  projectId: '',
  boardVersion: 0,
  columns: columnsAdapter.getInitialState(),
  tasks: tasksAdapter.getInitialState(),
  columnTaskOrder: {},
  optimisticSnapshot: null,
  history: {
    past: [],
    future: [],
  },
};

export const kanbanSlice = createSlice({
  name: 'kanban',
  initialState,
  reducers: {
    hydrateBoard(
      state,
      action: PayloadAction<{
        projectId: string;
        boardVersion?: number;
        columns: BoardColumn[];
        tasks: KanbanTaskEntity[];
        preserveHistory?: boolean;
      }>,
    ) {
      const { projectId, boardVersion = 0, columns, tasks, preserveHistory = false } = action.payload;
      const switchedProject = state.projectId !== projectId;
      state.projectId = projectId;
      state.boardVersion = boardVersion;
      columnsAdapter.setAll(state.columns, columns);
      tasksAdapter.setAll(state.tasks, tasks);
      state.columnTaskOrder = buildColumnTaskOrder(columns, tasks);
      state.optimisticSnapshot = null;
      if (switchedProject || !preserveHistory) {
        state.history = { past: [], future: [] };
      }
    },

    moveTaskOptimistic(
      state,
      action: PayloadAction<{
        taskId: string;
        targetColumnId: string;
        beforeTaskId?: string | null;
        recordHistory?: boolean;
      }>,
    ) {
      const { taskId, targetColumnId, beforeTaskId = null, recordHistory = true } = action.payload;
      const existing = state.tasks.entities[taskId];
      const targetColumn = state.columns.entities[targetColumnId];
      if (!existing || !targetColumn) return;

      const fromColumnId = existing.columnId || '';
      const fromBeforeTaskId = fromColumnId ? findNextTaskId(state.columnTaskOrder, fromColumnId, taskId) : null;
      if (fromColumnId === targetColumnId && fromBeforeTaskId === beforeTaskId) return;

      state.optimisticSnapshot = {
        taskId,
        previousTask: { ...existing },
        previousOrder: cloneOrder(state.columnTaskOrder),
        recordedHistory: Boolean(recordHistory && fromColumnId),
      };

      tasksAdapter.updateOne(state.tasks, {
        id: taskId,
        changes: {
          columnId: targetColumn.id,
          status: targetColumn.statusGroup,
        },
      });
      state.columnTaskOrder = insertTaskInOrder(state.columnTaskOrder, taskId, targetColumnId, beforeTaskId);

      if (recordHistory && fromColumnId) {
        const entry: MoveHistoryEntry = {
          taskId,
          fromColumnId,
          fromBeforeTaskId,
          toColumnId: targetColumnId,
          toBeforeTaskId: beforeTaskId,
        };
        state.history.past = [...state.history.past.slice(-(MAX_HISTORY - 1)), entry];
        state.history.future = [];
      }
    },

    commitTaskMove(
      state,
      action: PayloadAction<{
        taskId: string;
        columnId: string;
        status: StatusGroup | string;
        position?: number;
        version?: number;
      }>,
    ) {
      const { taskId, columnId, status, position, version } = action.payload;
      if (state.tasks.entities[taskId]) {
        tasksAdapter.updateOne(state.tasks, {
          id: taskId,
          changes: {
            columnId,
            status,
            ...(position !== undefined ? { position } : {}),
            ...(version !== undefined ? { version } : {}),
          },
        });
      }
      state.optimisticSnapshot = null;
    },

    rollbackTaskMove(state) {
      const snapshot = state.optimisticSnapshot;
      if (!snapshot) return;
      tasksAdapter.upsertOne(state.tasks, snapshot.previousTask);
      state.columnTaskOrder = snapshot.previousOrder;
      if (snapshot.recordedHistory && state.history.past.length > 0) {
        state.history.past = state.history.past.slice(0, -1);
      }
      state.optimisticSnapshot = null;
    },

    recordHistoryMove(state, action: PayloadAction<MoveHistoryEntry>) {
      state.history.past = [...state.history.past.slice(-(MAX_HISTORY - 1)), action.payload];
      state.history.future = [];
    },

    popUndoEntry(state) {
      if (state.history.past.length === 0) return;
      const last = state.history.past[state.history.past.length - 1];
      state.history.past = state.history.past.slice(0, -1);
      state.history.future = [last, ...state.history.future.slice(0, MAX_HISTORY - 1)];
    },

    popRedoEntry(state) {
      if (state.history.future.length === 0) return;
      const [first, ...rest] = state.history.future;
      state.history.future = rest;
      state.history.past = [...state.history.past.slice(-(MAX_HISTORY - 1)), first];
    },

    upsertColumn(state, action: PayloadAction<BoardColumn>) {
      columnsAdapter.upsertOne(state.columns, action.payload);
      if (!state.columnTaskOrder[action.payload.id]) {
        state.columnTaskOrder[action.payload.id] = [];
      }
    },

    renameColumnEntity(state, action: PayloadAction<{ id: string; title: string }>) {
      columnsAdapter.updateOne(state.columns, {
        id: action.payload.id,
        changes: { title: action.payload.title },
      });
    },

    reorderColumnEntities(state, action: PayloadAction<string[]>) {
      const nextIds = action.payload.filter((id) => Boolean(state.columns.entities[id]));
      if (nextIds.length === state.columns.ids.length) {
        state.columns.ids = nextIds;
      }
    },

    removeColumnEntity(state, action: PayloadAction<string>) {
      columnsAdapter.removeOne(state.columns, action.payload);
      delete state.columnTaskOrder[action.payload];
    },

    clearBoard(state) {
      state.projectId = '';
      state.boardVersion = 0;
      columnsAdapter.removeAll(state.columns);
      tasksAdapter.removeAll(state.tasks);
      state.columnTaskOrder = {};
      state.optimisticSnapshot = null;
      state.history = { past: [], future: [] };
    },
  },
});

export const {
  hydrateBoard,
  moveTaskOptimistic,
  commitTaskMove,
  rollbackTaskMove,
  recordHistoryMove,
  popUndoEntry,
  popRedoEntry,
  upsertColumn,
  renameColumnEntity,
  reorderColumnEntities,
  removeColumnEntity,
  clearBoard,
} = kanbanSlice.actions;

type RootWithKanban = { kanban: KanbanState };

const selectKanbanSlice = (state: RootWithKanban) => state.kanban;

export const columnsSelectors = columnsAdapter.getSelectors<RootWithKanban>(
  (state) => state.kanban.columns,
);
export const tasksSelectors = tasksAdapter.getSelectors<RootWithKanban>(
  (state) => state.kanban.tasks,
);

export const selectAllColumns = columnsSelectors.selectAll;
export const selectColumnById = columnsSelectors.selectById;
export const selectAllTasks = tasksSelectors.selectAll;
export const selectTaskById = tasksSelectors.selectById;

export const selectColumnTaskOrder = createSelector(
  [selectKanbanSlice],
  (kanban) => kanban.columnTaskOrder,
);

export const selectTasksByColumnMap = createSelector(
  [selectAllColumns, (state: RootWithKanban) => state.kanban.tasks.entities, selectColumnTaskOrder],
  (columns, entities, order) => {
    const map = new Map<string, KanbanTaskEntity[]>();
    for (const col of columns) {
      const ids = order[col.id] ?? [];
      const list: KanbanTaskEntity[] = [];
      for (const id of ids) {
        const entity = entities[id];
        if (entity) list.push(entity);
      }
      map.set(col.id, list);
    }
    return map;
  },
);

export const makeSelectColumnTasks = (columnId: string) =>
  createSelector(
    [(state: RootWithKanban) => state.kanban.tasks.entities, (state: RootWithKanban) => state.kanban.columnTaskOrder[columnId]],
    (entities, ids) => {
      if (!ids?.length) return [];
      const list: KanbanTaskEntity[] = [];
      for (const id of ids) {
        const entity = entities[id];
        if (entity) list.push(entity);
      }
      return list;
    },
  );

export const selectKanbanCounts = createSelector(
  [selectAllColumns, selectAllTasks, selectColumnTaskOrder],
  (columns, tasks, order) => {
    const byColumn: Record<string, number> = {};
    for (const col of columns) {
      byColumn[col.id] = (order[col.id] ?? []).length;
    }
    const done = tasks.filter((t) => t.status === 'DONE').length;
    return {
      total: tasks.length,
      done,
      byColumn,
    };
  },
);

export const selectCanUndo = createSelector(
  [selectKanbanSlice],
  (kanban) => kanban.history.past.length > 0,
);

export const selectCanRedo = createSelector(
  [selectKanbanSlice],
  (kanban) => kanban.history.future.length > 0,
);

export const selectUndoEntry = createSelector(
  [selectKanbanSlice],
  (kanban) => (kanban.history.past.length > 0 ? kanban.history.past[kanban.history.past.length - 1] : null),
);

export const selectRedoEntry = createSelector(
  [selectKanbanSlice],
  (kanban) => (kanban.history.future.length > 0 ? kanban.history.future[0] : null),
);

export default kanbanSlice.reducer;

