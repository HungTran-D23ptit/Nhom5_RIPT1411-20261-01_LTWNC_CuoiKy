import type { Notification, NotificationTarget, NotificationTargetType } from './types';

export const TYPE_LABELS: Record<string, string> = {
  EVIDENCE_SUBMITTED: 'Minh chứng mới',
  EVIDENCE_REVIEWED: 'Duyệt minh chứng',
  TASK_RESULT_SUBMITTED: 'Kết quả chờ duyệt',
  TASK_RESULT_REVIEWED: 'Duyệt kết quả',
  TASK_UNBLOCKED: 'Gỡ chặn / mở khóa task',
  TASK_ASSIGNED: 'Giao việc',
  TASK_REASSIGNED: 'Đổi người thực hiện',
  TASK_MOVED: 'Cập nhật bảng',
  TASK_COMMENT_ADDED: 'Bình luận',
  TASK_DUE_SOON: 'Nhắc hạn',
  TASK_EXTENSION_REQUESTED: 'Yêu cầu gia hạn',
  TASK_EXTENSION_DECIDED: 'Duyệt gia hạn',
  TASK_BLOCKER_REPORTED: 'Báo cáo vướng mắc',
  TASK_BLOCKER_RESOLVED: 'Gỡ vướng mắc',
};

export function typeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type.replace(/_/g, ' ').toLowerCase();
}

export type BusinessKind = 'assign' | 'comment' | 'deadline' | 'review' | 'unblock' | 'other';

const BUSINESS_LABELS: Record<BusinessKind, string> = {
  assign: 'Giao việc',
  comment: 'Bình luận',
  deadline: 'Nhắc hạn',
  review: 'Duyệt',
  unblock: 'Gỡ chặn',
  other: 'Khác',
};

const BUSINESS_CLASS: Record<BusinessKind, string> = {
  assign: 'text-blue-600 dark:text-blue-400',
  comment: 'text-pink-600 dark:text-pink-400',
  deadline: 'text-amber-600 dark:text-amber-400',
  review: 'text-red-600 dark:text-red-400',
  unblock: 'text-violet-600 dark:text-violet-400',
  other: 'text-slate-500 dark:text-slate-400',
};

export function businessKind(type: string): BusinessKind {
  switch (type) {
    case 'TASK_ASSIGNED':
    case 'TASK_REASSIGNED':
    case 'TASK_MOVED':
      return 'assign';
    case 'TASK_COMMENT_ADDED':
      return 'comment';
    case 'TASK_DUE_SOON':
    case 'TASK_EXTENSION_REQUESTED':
      return 'deadline';
    case 'EVIDENCE_SUBMITTED':
    case 'EVIDENCE_REVIEWED':
    case 'TASK_RESULT_SUBMITTED':
    case 'TASK_RESULT_REVIEWED':
    case 'TASK_EXTENSION_DECIDED':
      return 'review';
    case 'TASK_UNBLOCKED':
    case 'TASK_BLOCKER_REPORTED':
    case 'TASK_BLOCKER_RESOLVED':
      return 'unblock';
    default:
      return 'other';
  }
}

export function businessLabel(type: string): string {
  const kind = businessKind(type);
  return kind === 'other' ? typeLabel(type) : BUSINESS_LABELS[kind];
}

export function businessClass(type: string): string {
  return BUSINESS_CLASS[businessKind(type)];
}

export type NotificationIconKind =
  | 'evidence'
  | 'result'
  | 'unlock'
  | 'assign'
  | 'comment'
  | 'deadline'
  | 'extension'
  | 'blocker'
  | 'generic';

export function iconKindForType(type: string): NotificationIconKind {
  switch (type) {
    case 'EVIDENCE_SUBMITTED':
    case 'EVIDENCE_REVIEWED':
      return 'evidence';
    case 'TASK_RESULT_SUBMITTED':
    case 'TASK_RESULT_REVIEWED':
      return 'result';
    case 'TASK_UNBLOCKED':
    case 'TASK_BLOCKER_REPORTED':
    case 'TASK_BLOCKER_RESOLVED':
      return 'unlock';
    case 'TASK_ASSIGNED':
    case 'TASK_REASSIGNED':
    case 'TASK_MOVED':
      return 'assign';
    case 'TASK_COMMENT_ADDED':
      return 'comment';
    case 'TASK_DUE_SOON':
      return 'deadline';
    case 'TASK_EXTENSION_REQUESTED':
    case 'TASK_EXTENSION_DECIDED':
      return 'extension';
    default:
      return 'generic';
  }
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

export function deepLinkForTarget(projectId: string, target: NotificationTarget): string {
  switch (target.type) {
    case 'EVIDENCE':
      return `/projects/${projectId}/evidence?evidence=${encodeURIComponent(target.id)}`;
    case 'DOCUMENT':
      return `/projects/${projectId}/documents?document=${encodeURIComponent(target.id)}`;
    case 'TASK':
      return `/projects/kanban?task=${encodeURIComponent(target.id)}`;
    case 'TASK_RESULT': {
      const taskId = target.taskId || target.id;
      return `/projects/kanban?task=${encodeURIComponent(taskId)}`;
    }
    case 'REQUIREMENT':
      return `/projects/${projectId}/evidence`;
    default:
      return `/projects/kanban`;
  }
}

export function deepLinkForNotification(notification: Pick<Notification, 'projectId' | 'target'>): string {
  return deepLinkForTarget(notification.projectId, notification.target);
}

export const OPEN_ERROR_MESSAGES: Partial<Record<number, string>> = {
  403: 'Bạn không còn quyền truy cập dự án của thông báo này.',
  404: 'Không tìm thấy thông báo.',
  410: 'Đối tượng liên quan đã bị xóa hoặc không còn tồn tại.',
};

export function isOpenableTargetType(type: NotificationTargetType): boolean {
  return type === 'EVIDENCE' || type === 'DOCUMENT' || type === 'TASK' || type === 'TASK_RESULT' || type === 'REQUIREMENT';
}
