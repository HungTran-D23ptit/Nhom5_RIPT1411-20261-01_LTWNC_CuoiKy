import { MAX_COLUMN_NAME_LENGTH } from '../constants';
import type { BoardColumn } from '../types';

export const control = 'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-slate-800';
export const iconButton = 'grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-slate-500 hover:bg-slate-200 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white';
export const primary = 'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45';
export const input = 'w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus-visible:border-blue-500 focus-visible:outline-2 focus-visible:outline-blue-500 dark:border-slate-700 dark:bg-[#0c111d] dark:text-slate-100';

export function duplicateColumnName(columns: BoardColumn[], name: string, currentId?: string) {
  return columns.some((col) => col.id !== currentId && col.title.trim().toLowerCase() === name.trim().toLowerCase());
}

export function validateColumnName(columns: BoardColumn[], name: string, currentId?: string) {
  if (!name.trim()) return 'Nhập tên cột.';
  if (name.trim().length > MAX_COLUMN_NAME_LENGTH) return 'Tên cột dài tối đa 100 ký tự.';
  if (duplicateColumnName(columns, name, currentId)) return 'Tên cột đã tồn tại trong bảng.';
  return '';
}

export const keepGroupMessage = 'Mỗi nhóm trạng thái phải còn ít nhất một cột.';

export function moveColumnId(ids: string[], id: string, direction: -1 | 1) {
  const index = ids.indexOf(id);
  const swapIndex = index + direction;
  const other = ids[swapIndex];
  if (index < 0 || !other) return ids;
  const next = [...ids];
  next[index] = other;
  next[swapIndex] = id;
  return next;
}
