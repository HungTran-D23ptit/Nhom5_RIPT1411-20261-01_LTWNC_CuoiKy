import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createKanbanColumnApi, deleteKanbanColumnApi, getKanbanColumnTasksApi, getProjectKanbanApi,
  moveKanbanTaskApi, renameKanbanColumnApi, reorderKanbanColumnsApi,
} from 'api/board.api';
import store from 'states/configureStore';
import {
  commitTaskMove,
  hydrateBoard,
  moveTaskOptimistic,
  popRedoEntry,
  popUndoEntry,
  rollbackTaskMove,
  selectCanRedo,
  selectCanUndo,
  selectRedoEntry,
  selectUndoEntry,
} from 'states/modules/kanban';
import { CARDS_PER_COLUMN, STATUS_GROUPS } from '../constants';
import { deleteColumnWithMove } from '../deleteColumnFlow';
import { errorCode, errorStatus, isUnconfirmedPlacement, shouldRefreshBoard } from '../errors';
import { toColumn, toIssue } from '../mappers';
import { applyTaskPlacement, isSamePlacement } from '../taskPlacement';
import { unwrapData } from 'src/features/shared/types/api';

const emptyBoard = {
  columns: [], boardIssues: [], columnMeta: {}, boardVersion: 1, unmappedTaskCount: 0,
  boardStatus: 'idle', boardError: null, isRefreshing: false, boardRevision: 0,
};

const deletionApi = {
  getBoard: getProjectKanbanApi, getColumnTasks: getKanbanColumnTasksApi,
  moveTask: moveKanbanTaskApi, deleteColumn: deleteKanbanColumnApi,
};

const toMeta = (column) => ({ taskCount: column.taskCount ?? 0, nextCursor: column.nextCursor ?? null, loadingMore: false, error: null });

export function useKanbanBoard(projectId, canManageColumns, reloadAccess, userId) {
  const scope = useMemo(() => ({ projectId, userId }), [projectId, userId]);
  const activeScope = useRef(scope);
  activeScope.current = scope;
  const [snapshot, setSnapshot] = useState(null);
  const [columnMutationScope, setColumnMutationScope] = useState(null);
  const [taskMutation, setTaskMutation] = useState(null);
  const [historyTick, setHistoryTick] = useState(0);
  const read = useRef(null);
  const mutation = useRef(null);
  const deferredRefresh = useRef(null);
  const pages = useRef(new Map());
  const board = snapshot?.scope === scope ? snapshot : emptyBoard;
  const currentTaskMutation = taskMutation?.scope === scope ? taskMutation : null;

  const updateBoard = useCallback((update) => {
    if (activeScope.current !== scope) return;
    setSnapshot((previous) => {
      const current = previous?.scope === scope ? previous : emptyBoard;
      return { ...current, ...update(current), scope };
    });
  }, [scope]);

  const readBoard = useCallback(async (loadedCounts = {}) => {
    if (!projectId || activeScope.current !== scope) return;
    if (deferredRefresh.current === scope) deferredRefresh.current = null;
    read.current?.abort();
    for (const request of pages.current.values()) request.abort();
    pages.current.clear();
    const controller = new AbortController();
    read.current = controller;
    updateBoard((prev) => ({
      boardStatus: prev.columns.length ? 'success' : 'loading',
      isRefreshing: Boolean(prev.columns.length),
      boardError: null,
      columnMeta: Object.fromEntries(Object.entries(prev.columnMeta).map(([id, meta]) => [id, { ...meta, loadingMore: false }])),
    }));
    try {
      const response = await getProjectKanbanApi(projectId, { params: { cardsPerColumn: CARDS_PER_COLUMN }, signal: controller.signal });
      if (controller.signal.aborted) return;
      const data = unwrapData(response.data);
      if (!Array.isArray(data?.columns)) throw new Error('Gateway trả dữ liệu bảng Kanban không hợp lệ.');
      const columns = data.columns.map(toColumn);
      const loaded = await Promise.all(data.columns.map(async (column, index) => {
        const cards = column.cards.map((card) => toIssue(card, columns[index]));
        let nextCursor = column.nextCursor;
        while (!controller.signal.aborted && nextCursor && cards.length < (loadedCounts[column.id] ?? 0)) {
          const page = unwrapData((await getKanbanColumnTasksApi(projectId, column.id, {
            cursor: nextCursor, limit: CARDS_PER_COLUMN,
          }, { signal: controller.signal })).data);
          cards.push(...page.cards.map((card) => toIssue(card, columns[index])));
          if (page.nextCursor === nextCursor) throw new Error('Không tải được thứ tự thẻ mới nhất.');
          nextCursor = page.nextCursor;
        }
        return { cards, meta: toMeta({ ...column, nextCursor }) };
      }));
      if (controller.signal.aborted) return;
      const cardsById = new Map();
      for (const { cards } of loaded) {
        for (const card of cards) if (!cardsById.has(card.id)) cardsById.set(card.id, card);
      }
      const allCards = [...cardsById.values()];
      updateBoard((prev) => ({
        columns,
        boardIssues: allCards,
        columnMeta: Object.fromEntries(columns.map(({ id }, index) => [id, loaded[index].meta])),
        boardVersion: data.boardVersion,
        unmappedTaskCount: data.unmappedTaskCount,
        boardStatus: 'success',
        isRefreshing: false,
        boardRevision: prev.boardRevision + 1,
      }));
      store.dispatch(hydrateBoard({
        projectId,
        boardVersion: data.boardVersion,
        columns,
        tasks: allCards,
        preserveHistory: store.getState().kanban?.projectId === projectId,
      }));
      setHistoryTick((tick) => tick + 1);
      return true;
    } catch (error) {
      if (controller.signal.aborted) return;
      const accessLost = [401, 403, 404].includes(errorStatus(error));
      updateBoard(() => ({
        ...(accessLost ? emptyBoard : {}),
        boardStatus: 'error',
        boardError: error,
        isRefreshing: false,
      }));
    } finally {
      if (read.current === controller) read.current = null;
    }
  }, [projectId, scope, updateBoard]);

  const refreshBoard = useCallback(() => {
    if (activeScope.current !== scope) return;
    if (mutation.current) { deferredRefresh.current = scope; return; }
    return readBoard();
  }, [readBoard, scope]);

  useEffect(() => {
    refreshBoard();
    const pendingPages = pages.current;
    return () => {
      read.current?.abort();
      mutation.current?.abort();
      mutation.current = null;
      deferredRefresh.current = null;
      for (const request of pendingPages.values()) request.abort();
      pendingPages.clear();
    };
  }, [refreshBoard]);

  const loadMoreColumn = async (columnId) => {
    const column = board.columns.find(({ id }) => id === columnId);
    const cursor = board.columnMeta[columnId]?.nextCursor;
    if (!column || !cursor || board.boardStatus !== 'success' || read.current || mutation.current || pages.current.has(columnId)) return;
    const controller = new AbortController();
    pages.current.set(columnId, controller);
    const setMeta = (next) => updateBoard((prev) => ({
      columnMeta: prev.columnMeta[columnId]
        ? { ...prev.columnMeta, [columnId]: { ...prev.columnMeta[columnId], ...next } }
        : prev.columnMeta,
    }));
    setMeta({ loadingMore: true, error: null });
    try {
      const response = await getKanbanColumnTasksApi(projectId, columnId, { cursor, limit: CARDS_PER_COLUMN }, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const data = unwrapData(response.data);
      if (!Array.isArray(data?.cards) || data.nextCursor === cursor) {
        throw new Error('Gateway trả dữ liệu tải thêm thẻ không hợp lệ.');
      }
      updateBoard((prev) => {
        const seen = new Set(prev.boardIssues.map(({ id }) => id));
        const additions = [];
        for (const card of data.cards) {
          if (seen.has(card.id)) continue;
          seen.add(card.id);
          additions.push(toIssue(card, column));
        }
        return {
          boardIssues: [...prev.boardIssues, ...additions],
          columnMeta: { ...prev.columnMeta, [columnId]: { ...prev.columnMeta[columnId], nextCursor: data.nextCursor, loadingMore: false, error: null } },
        };
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (shouldRefreshBoard(error)) await refreshBoard();
      setMeta({ loadingMore: false, error });
    } finally {
      if (pages.current.get(columnId) === controller) pages.current.delete(columnId);
    }
  };

  const changeColumns = async (action, optimisticColumns, refreshAfter = false) => {
    if (!canManageColumns) throw { status: 403 };
    if (!projectId || activeScope.current !== scope || read.current || mutation.current || board.boardStatus !== 'success') {
      throw new Error('Bảng đang cập nhật. Vui lòng thử lại.');
    }
    const controller = new AbortController();
    mutation.current = controller;
    setColumnMutationScope(scope);
    if (optimisticColumns) updateBoard(() => ({ columns: optimisticColumns }));
    try {
      return await action(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        if (optimisticColumns) updateBoard(() => ({ columns: board.columns }));
        if (errorStatus(error) === 403 || errorCode(error) === 'PROJECT_NOT_ACTIVE') reloadAccess();
        if (!refreshAfter && shouldRefreshBoard(error)) await readBoard();
      }
      throw error;
    } finally {
      if (refreshAfter && !controller.signal.aborted) await readBoard();
      if (mutation.current === controller) {
        mutation.current = null;
        setColumnMutationScope(null);
        if (deferredRefresh.current === scope) void refreshBoard();
      }
    }
  };

  const createColumn = (name, statusGroup) => changeColumns(async (signal) => {
    const response = await createKanbanColumnApi(projectId, { name, statusGroup, boardVersion: board.boardVersion }, { signal });
    if (signal.aborted) return;
    const data = unwrapData(response.data);
    updateBoard((prev) => ({
      columns: [...prev.columns, toColumn(data.column)],
      boardVersion: data.boardVersion,
      columnMeta: { ...prev.columnMeta, [data.column.id]: toMeta(data.column) },
    }));
  });

  const renameColumn = async (columnId, name) => {
    if (board.columns.find(({ id }) => id === columnId)?.title === name) return;
    return changeColumns(async (signal) => {
      const response = await renameKanbanColumnApi(projectId, columnId, { name, boardVersion: board.boardVersion }, { signal });
      if (signal.aborted) return;
      const data = unwrapData(response.data);
      updateBoard((prev) => ({
        columns: prev.columns.map((col) => col.id === columnId ? toColumn(data.column) : col),
        boardVersion: data.boardVersion,
      }));
    }, board.columns.map((col) => col.id === columnId ? { ...col, title: name } : col));
  };

  const reorderColumns = async (ids) => {
    const byId = new Map(board.columns.map((col) => [col.id, col]));
    if (ids.length !== byId.size || new Set(ids).size !== byId.size || ids.some((id) => !byId.has(id))) {
      throw new Error('Danh sách cột đã thay đổi. Hãy mở lại phần quản lý cột.');
    }
    if (ids.every((id, index) => id === board.columns[index].id)) return;
    const ordered = ids.map((id) => byId.get(id));
    return changeColumns(async (signal) => {
      const response = await reorderKanbanColumnsApi(projectId, { columnIds: ids, boardVersion: board.boardVersion }, { signal });
      if (signal.aborted) return;
      const data = unwrapData(response.data);
      const columns = data.columns.map(toColumn);
      updateBoard(() => ({ columns, boardVersion: data.boardVersion }));
      if (Object.keys(STATUS_GROUPS).some((group) =>
        board.columns.find((c) => c.statusGroup === group)?.id !== columns.find((c) => c.statusGroup === group)?.id
      )) await readBoard();
    }, ordered);
  };

  const removeColumn = (columnId, targetColumnId, onProgress) => changeColumns(
    (signal) => deleteColumnWithMove({ projectId, columnId, targetColumnId, api: deletionApi, signal, onProgress }),
    undefined,
    true,
  );

  const placeTask = async (task, targetColumnId, beforeTaskId, { onError, onSaved, recordHistory = true } = {}) => {
    if (!projectId || activeScope.current !== scope || read.current || mutation.current || board.boardStatus !== 'success') return;
    const target = board.columns.find(({ id }) => id === targetColumnId);
    if (!target || (beforeTaskId !== null && !board.boardIssues.some((card) =>
      card.id === beforeTaskId && card.id !== task.id && card.columnId === targetColumnId
    ))) {
      onError?.({ status: 409, detail: { code: 'KANBAN_ANCHOR_CONFLICT' } });
      await refreshBoard();
      return;
    }
    if (isSamePlacement(board, task, targetColumnId, beforeTaskId)) return;
    if (!Number.isInteger(task.version) || task.version < 1) {
      onError?.({ status: 409, detail: { code: 'TASK_VERSION_CONFLICT' } });
      await refreshBoard();
      return;
    }

    const controller = new AbortController();
    const isCurrent = () => activeScope.current === scope && !controller.signal.aborted;
    mutation.current = controller;
    for (const request of pages.current.values()) request.abort();
    pages.current.clear();
    updateBoard((prev) => ({ columnMeta: Object.fromEntries(Object.entries(prev.columnMeta).map(
      ([id, meta]) => [id, { ...meta, loadingMore: false }],
    )) }));
    const loadedCounts = {};
    for (const card of board.boardIssues) loadedCounts[card.columnId] = (loadedCounts[card.columnId] ?? 0) + 1;
    const optimisticTask = { ...task, columnId: target.id, status: target.statusGroup };
    setTaskMutation({ scope, task, optimisticTask, beforeTaskId });
    store.dispatch(moveTaskOptimistic({
      taskId: task.id,
      targetColumnId: target.id,
      beforeTaskId,
      recordHistory,
    }));
    setHistoryTick((tick) => tick + 1);

    try {
      const response = await moveKanbanTaskApi(projectId, task.id, {
        version: task.version, targetColumnId, beforeTaskId,
      }, { signal: controller.signal });
      if (!isCurrent()) return;
      const { id, columnId, status, position, version } = unwrapData(response.data) ?? {};
      if (id !== task.id || !columnId || !status || !Number.isInteger(version)) {
        throw new Error('Gateway trả dữ liệu vị trí công việc không hợp lệ.');
      }
      const saved = { ...task, columnId, status, position, version };
      updateBoard((prev) => applyTaskPlacement(prev, task, saved, beforeTaskId));
      setTaskMutation({ scope, optimisticTask: saved, committed: true });
      store.dispatch(commitTaskMove({ taskId: id, columnId, status, position, version }));
      const refreshed = await readBoard(loadedCounts);
      if (isCurrent()) onSaved?.(saved, refreshed);
      return true;
    } catch (error) {
      if (!isCurrent()) return;
      setTaskMutation({ scope });
      store.dispatch(rollbackTaskMove());
      setHistoryTick((tick) => tick + 1);
      onError?.(error);
      const status = errorStatus(error);
      const code = errorCode(error);
      if (status === 403 || code === 'PROJECT_NOT_ACTIVE') reloadAccess();
      if (shouldRefreshBoard(error) || isUnconfirmedPlacement(error) || [401, 404].includes(status) ||
          ['TASK_DEPENDENCIES_UNMET', 'TASK_STATE_CONFLICT'].includes(code)) {
        await readBoard(loadedCounts);
      }
      return false;
    } finally {
      if (mutation.current === controller) {
        mutation.current = null;
        setTaskMutation(null);
        if (deferredRefresh.current === scope) void readBoard(loadedCounts);
      }
    }
  };

  const undoMove = async ({ onError, onSaved } = {}) => {
    const state = store.getState();
    const entry = selectUndoEntry(state);
    if (!entry) return false;
    const task = board.boardIssues.find((item) => item.id === entry.taskId);
    if (!task) return false;
    const beforeId = entry.fromBeforeTaskId && board.boardIssues.some((c) => c.id === entry.fromBeforeTaskId && c.columnId === entry.fromColumnId)
      ? entry.fromBeforeTaskId
      : null;
    const ok = await placeTask(task, entry.fromColumnId, beforeId, { onError, onSaved, recordHistory: false });
    if (ok) {
      store.dispatch(popUndoEntry());
      setHistoryTick((tick) => tick + 1);
    }
    return Boolean(ok);
  };

  const redoMove = async ({ onError, onSaved } = {}) => {
    const state = store.getState();
    const entry = selectRedoEntry(state);
    if (!entry) return false;
    const task = board.boardIssues.find((item) => item.id === entry.taskId);
    if (!task) return false;
    const beforeId = entry.toBeforeTaskId && board.boardIssues.some((c) => c.id === entry.toBeforeTaskId && c.columnId === entry.toColumnId)
      ? entry.toBeforeTaskId
      : null;
    const ok = await placeTask(task, entry.toColumnId, beforeId, { onError, onSaved, recordHistory: false });
    if (ok) {
      store.dispatch(popRedoEntry());
      setHistoryTick((tick) => tick + 1);
    }
    return Boolean(ok);
  };

  const reduxState = store.getState();
  const sameReduxProject = reduxState.kanban?.projectId === projectId;
  const canUndo = Boolean(historyTick >= 0 && sameReduxProject && selectCanUndo(reduxState));
  const canRedo = Boolean(historyTick >= 0 && sameReduxProject && selectCanRedo(reduxState));

  const optimisticTask = currentTaskMutation?.optimisticTask;
  const display = optimisticTask && !currentTaskMutation.committed
    ? { ...board, ...applyTaskPlacement(board, currentTaskMutation.task, optimisticTask, currentTaskMutation.beforeTaskId) }
    : board;

  return {
    ...display, isManagingColumns: columnMutationScope === scope,
    isPlacingTask: Boolean(currentTaskMutation), optimisticTask, placeTask,
    canUndo, canRedo, undoMove, redoMove,
    refreshBoard, loadMoreColumn, createColumn, renameColumn, reorderColumns, deleteColumnWithMove: removeColumn,
    setBoardIssues: (update) => updateBoard((prev) => ({ boardIssues: update(prev.boardIssues) })),
  };
}
