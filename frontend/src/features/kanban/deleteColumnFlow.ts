import { errorCode, errorStatus } from './errors';
import { unwrapData } from '../shared/types/api';
import type { KanbanCard, KanbanColumn } from './types';

type ApiResponse<T> = { data: T | { success: true; data: T } };
type Config = { signal?: AbortSignal };
type Card = Pick<KanbanCard, 'id' | 'code' | 'version'>;

interface DeleteColumnOptions {
  projectId: string;
  columnId: string;
  targetColumnId?: string;
  api: {
    getBoard: (id: string, config: Config & { params: { cardsPerColumn: number } }) => Promise<ApiResponse<{ columns: KanbanColumn[]; boardVersion: number }>>;
    getColumnTasks: (id: string, columnId: string, params: { limit: number; cursor?: string }, config: Config) => Promise<ApiResponse<{ cards: Card[]; nextCursor: string | null }>>;
    moveTask: (id: string, taskId: string, payload: { version: number; targetColumnId: string; beforeTaskId: null }, config: Config) => Promise<unknown>;
    deleteColumn: (id: string, columnId: string, boardVersion: number, config: Config) => Promise<unknown>;
  };
  signal?: AbortSignal;
  onProgress?: (completed: number, total: number) => void;
}

export async function deleteColumnWithMove({ projectId, columnId, targetColumnId, api, signal, onProgress }: DeleteColumnOptions) {
  const config = { signal };
  const readBoard = async () => unwrapData<{ columns: KanbanColumn[]; boardVersion: number }>(
    (await api.getBoard(projectId, { ...config, params: { cardsPerColumn: 1 } })).data,
  );
  const initialBoard = await readBoard();
  const column = initialBoard.columns.find(({ id }) => id === columnId);
  if (!column) throw { detail: { code: 'KANBAN_COLUMN_NOT_FOUND' } };
  const destinations = initialBoard.columns.filter(({ id, statusGroup }) => id !== columnId && statusGroup === column.statusGroup);
  if (!destinations.length) throw { detail: { code: 'LAST_COLUMN_IN_GROUP' } };
  if (targetColumnId && !destinations.some(({ id }) => id === targetColumnId)) {
    throw { detail: { code: 'KANBAN_COLUMN_NOT_FOUND' } };
  }

  const cards = new Map<string, Card>();
  if (targetColumnId) {
    let cursor: string | undefined;
    do {
      signal?.throwIfAborted();
      const response = await api.getColumnTasks(projectId, columnId, { limit: 100, cursor }, config);
      const page = unwrapData<{ cards: Card[]; nextCursor: string | null }>(response.data);
      page.cards.forEach((card) => cards.set(card.id, card));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
  }

  const failed: { card: Card; error: unknown }[] = [];
  let completed = 0;
  if (targetColumnId) {
    onProgress?.(0, cards.size);
    for (const card of cards.values()) {
      signal?.throwIfAborted();
      try {
        await api.moveTask(projectId, card.id, { version: card.version, targetColumnId, beforeTaskId: null }, config);
      } catch (error) {
        if (signal?.aborted || errorStatus(error) === 403 || errorStatus(error) === 401 || errorCode(error) === 'PROJECT_NOT_ACTIVE') throw error;
        failed.push({ card, error });
      }
      completed++;
      onProgress?.(completed, cards.size);
    }
  }

  const moved = completed - failed.length;
  if (failed.length) return { ok: false as const, moved, failed };

  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted();
    const board = targetColumnId || attempt ? await readBoard() : initialBoard;
    const source = board.columns.find(({ id }) => id === columnId);
    if (!source) throw { detail: { code: 'KANBAN_COLUMN_NOT_FOUND' } };
    if (source.taskCount) return { ok: false as const, moved, remaining: source.taskCount };
    try {
      await api.deleteColumn(projectId, columnId, board.boardVersion, config);
      return { ok: true as const, moved };
    } catch (error) {
      if (errorCode(error) === 'COLUMN_NOT_EMPTY') return { ok: false as const, moved };
      if (attempt || errorCode(error) !== 'KANBAN_VERSION_CONFLICT') throw error;
    }
  }
}
