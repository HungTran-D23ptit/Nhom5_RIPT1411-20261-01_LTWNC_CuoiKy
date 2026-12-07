import type { Activity, ActivityFilterState, ActivityQuery } from './types';

/** Known activity actions → Vietnamese labels for filters and list chips. */
export const ACTION_LABELS: Record<string, string> = {
  TASK_CREATED: 'Đã tạo công việc',
  TASK_ASSIGNED: 'Gán task',
  TASK_REASSIGNED: 'Đổi người phụ trách',
  TASK_MOVED: 'Di chuyển task',
  TASK_UPDATED: 'Cập nhật task',
  TASK_DELETED: 'Xóa task',
  TASK_REOPENED: 'Mở lại task',
  TASK_UNBLOCKED: 'Mở khóa task',
  TASK_DEPENDENCIES_UPDATED: 'Cập nhật phụ thuộc',
  TASK_BLOCKER_REPORTED: 'Báo blocker',
  TASK_BLOCKER_RESOLVED: 'Gỡ blocker',
  TASK_EXTENSION_REQUESTED: 'Xin gia hạn',
  TASK_EXTENSION_DECIDED: 'Duyệt gia hạn',
  TASK_RESULT_SUBMITTED: 'Nộp kết quả',
  TASK_RESULT_REVIEWED: 'Duyệt kết quả',
  EVIDENCE_SUBMITTED: 'Nộp minh chứng',
  EVIDENCE_UPDATED: 'Cập nhật minh chứng',
  EVIDENCE_WITHDRAWN: 'Rút minh chứng',
  EVIDENCE_REPLACED: 'Thay thế minh chứng',
  EVIDENCE_REVIEWED: 'Duyệt minh chứng',
  REQUIREMENT_EVIDENCE_LINKED: 'Liên kết yêu cầu–minh chứng',
  REQUIREMENT_EVIDENCE_UNLINKED: 'Gỡ liên kết yêu cầu–minh chứng',
  REQUIREMENT_ACCEPTED: 'Chấp nhận yêu cầu',
  DOCUMENT_UPLOADED: 'Tải lên tài liệu',
  DOCUMENT_UPDATED: 'Cập nhật tài liệu',
  DOCUMENT_DELETED: 'Xóa tài liệu',
  DOCUMENT_LINKED_AS_EVIDENCE: 'Gắn tài liệu làm minh chứng',
  TIMER_STARTED: 'Bắt đầu đếm giờ',
  TIMER_STOPPED: 'Dừng đếm giờ',
};

export const FILTER_ACTIONS = Object.keys(ACTION_LABELS).sort();

export const ENTITY_TYPE_LABELS: Record<string, string> = {
  PROJECT: 'Dự án',
  MEMBER: 'Thành viên',
  REPORT: 'Báo cáo',
  TASK: 'Task',
  TASK_RESULT: 'Kết quả',
  REQUIREMENT: 'Yêu cầu',
  EVIDENCE: 'Minh chứng',
  DOCUMENT: 'Tài liệu',
};

export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/_/g, ' ').toLowerCase();
}

const ACTION_KEYS = Object.keys(ACTION_LABELS);

/** Saturated chip: each known action keeps its own vivid hue (blue, red, yellow, pink, purple…). */
export function actionChipStyle(action: string): { backgroundColor: string; color: string } {
  const index = ACTION_KEYS.indexOf(action);
  const hue = index >= 0 ? Math.round((index * 360) / ACTION_KEYS.length) : 210;
  const yellow = hue >= 42 && hue <= 68;
  return {
    backgroundColor: `hsl(${hue} 92% ${yellow ? 48 : 44}%)`,
    color: yellow ? '#1c1917' : '#ffffff',
  };
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return formatDateTime(iso);
}

export const actorDisplay = (activity: Pick<Activity, 'actorName' | 'actorId'>): string =>
  activity.actorName?.trim() || (activity.actorId ? `#${activity.actorId.slice(-6)}` : '—');

export const INITIAL_FILTERS: ActivityFilterState = {
  actorId: '',
  action: '',
  from: '',
  to: '',
};

export type FilterAction =
  | { type: 'set'; field: keyof ActivityFilterState; value: string }
  | { type: 'reset' };

export function filtersReducer(state: ActivityFilterState, action: FilterAction): ActivityFilterState {
  switch (action.type) {
    case 'set':
      if (state[action.field] === action.value) return state;
      return { ...state, [action.field]: action.value };
    case 'reset':
      return INITIAL_FILTERS;
  }
}

export const countActiveFilters = (state: ActivityFilterState): number =>
  (Object.keys(INITIAL_FILTERS) as Array<keyof ActivityFilterState>).filter(
    (key) => state[key] !== INITIAL_FILTERS[key],
  ).length;

export type DateRangeError = 'range' | null;

export const dateRangeError = (state: Pick<ActivityFilterState, 'from' | 'to'>): DateRangeError =>
  state.from && state.to && state.from > state.to ? 'range' : null;

const startOfDayIso = (day: string): string => new Date(`${day}T00:00:00`).toISOString();
const endOfDayIso = (day: string): string => new Date(`${day}T23:59:59.999`).toISOString();

export function toActivityQuery(state: ActivityFilterState): ActivityQuery {
  const query: ActivityQuery = {};
  if (state.actorId) query.actorId = state.actorId;
  if (state.action) query.action = state.action;
  if (!dateRangeError(state)) {
    if (state.from) query.from = startOfDayIso(state.from);
    if (state.to) query.to = endOfDayIso(state.to);
  }
  return query;
}
