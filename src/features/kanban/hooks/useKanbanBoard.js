import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createKanbanColumnApi, deleteKanbanColumnApi, getKanbanColumnTasksApi, getProjectKanbanApi,
  moveKanbanTaskApi, renameKanbanColumnApi, reorderKanbanColumnsApi,
} from 'api/board.api';
import { CARDS_PER_COLUMN, STATUS_GROUPS } from '../constants';
import { deleteColumnWithMove } from '../deleteColumnFlow';
import { errorCode, errorStatus, shouldRefreshBoard } from '../errors';
import { toColumn, toIssue } from '../mappers';
import { unwrapData } from 'src/features/shared/types/api';

/**
 * @typedef {object} BoardSnapshot
 * @property {import('../types').BoardColumn[]} columns
 * @property {ReturnType<typeof toIssue>[]} boardIssues
 * @property {Record<string, {taskCount: number, nextCursor: string | null, loadingMore: boolean, error: unknown}>} columnMeta
 * @property {number} boardVersion
 * @property {number} unmappedTaskCount
 * @property {string} boardStatus
 * @property {unknown} boardError
 * @property {boolean} isRefreshing
 * @property {number} boardRevision
 */
/** @type {BoardSnapshot} */
const emptyBoard = {
  columns: [], boardIssues: [], columnMeta: {}, boardVersion: 1, unmappedTaskCount: 0,
  boardStatus: 'idle', boardError: null, isRefreshing: false, boardRevision: 0,
};

const deletionApi = {
  getBoard: getProjectKanbanApi, getColumnTasks: getKanbanColumnTasksApi,
  moveTask: moveKanbanTaskApi, deleteColumn: deleteKanbanColumnApi,
};

const toMeta = (column) => ({ taskCount: column.taskCount ?? 0, nextCursor: column.nextCursor ?? null, loadingMore: false, error: null });

export function useKanbanBoard(projectId, canManageColumns, reloadAccess) {
  const scope = useMemo(() => ({ projectId }), [projectId]);
  const activeScope = useRef(scope);
  activeScope.current = scope;
  const [snapshot, setSnapshot] = useState(null);
  const [mutationScope, setMutationScope] = useState(null);
  const read = useRef(null);
  const mutation = useRef(null);
  const pages = useRef(new Map());
  const board = snapshot?.scope === scope ? snapshot : emptyBoard;

  const updateBoard = useCallback((update) => {
    if (activeScope.current !== scope) return;
    setSnapshot((previous) => {
      const current = previous?.scope === scope ? previous : emptyBoard;
      return { ...current, ...update(current), scope };
    });
  }, [scope]);

  const refreshBoard = useCallback(async () => {
    if (!projectId || activeScope.current !== scope) return;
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
      updateBoard((prev) => ({
        columns,
        boardIssues: data.columns.flatMap((col, index) => col.cards.map((card) => toIssue(card, columns[index]))),
        columnMeta: Object.fromEntries(data.columns.map((col) => [col.id, toMeta(col)])),
        boardVersion: data.boardVersion,
        unmappedTaskCount: data.unmappedTaskCount,
        boardStatus: 'success',
        isRefreshing: false,
        boardRevision: prev.boardRevision + 1,
      }));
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

  useEffect(() => {
    refreshBoard();
    const pendingPages = pages.current;
    return () => {
      read.current?.abort();
      mutation.current?.abort();
      mutation.current = null;
      for (const request of pendingPages.values()) request.abort();
      pendingPages.clear();
    };
  }, [refreshBoard]);

  const loadMoreColumn = async (columnId) => {
    const column = board.columns.find(({ id }) => id === columnId);
    const cursor = board.columnMeta[columnId]?.nextCursor;
    if (!column || !cursor || read.current || mutation.current || pages.current.has(columnId)) return;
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
    setMutationScope(scope);
    if (optimisticColumns) updateBoard(() => ({ columns: optimisticColumns }));
    try {
      return await action(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        if (optimisticColumns) updateBoard(() => ({ columns: board.columns }));
        if (errorStatus(error) === 403 || errorCode(error) === 'PROJECT_NOT_ACTIVE') reloadAccess();
        if (!refreshAfter && shouldRefreshBoard(error)) await refreshBoard();
      }
      throw error;
    } finally {
      if (refreshAfter && !controller.signal.aborted) await refreshBoard();
      if (mutation.current === controller) {
        mutation.current = null;
        setMutationScope(null);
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
      )) await refreshBoard();
    }, ordered);
  };

  const removeColumn = (columnId, targetColumnId, onProgress) => changeColumns(
    (signal) => deleteColumnWithMove({ projectId, columnId, targetColumnId, api: deletionApi, signal, onProgress }),
    undefined,
    true,
  );

  return {
    ...board, isManagingColumns: mutationScope === scope,
    refreshBoard, loadMoreColumn, createColumn, renameColumn, reorderColumns, deleteColumnWithMove: removeColumn,
    setBoardIssues: (update) => updateBoard((prev) => ({ boardIssues: update(prev.boardIssues) })),
  };
}
