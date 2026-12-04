import type { PageParams } from 'src/features/shared/types/api';

export const NOTIFICATION_TARGET_TYPES = [
  'TASK',
  'TASK_RESULT',
  'REQUIREMENT',
  'EVIDENCE',
  'DOCUMENT',
] as const;
export type NotificationTargetType = (typeof NOTIFICATION_TARGET_TYPES)[number];

/** Common notification types emitted by board-service activity fans-out. */
export const NOTIFICATION_TYPES = [
  'EVIDENCE_REVIEWED',
  'TASK_RESULT_REVIEWED',
  'TASK_UNBLOCKED',
  'TASK_EXTENSION_DECIDED',
  'TASK_BLOCKER_RESOLVED',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number] | string;

export interface NotificationTarget {
  type: NotificationTargetType;
  id: string;
  taskId: string | null;
}

/** Mirrors activity-service `NotificationResponse`. */
export interface Notification {
  id: string;
  recipientId: string;
  projectId: string;
  type: string;
  title: string;
  body: string;
  actorId: string | null;
  target: NotificationTarget;
  readAt: string | null;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationQuery {
  projectId?: string;
  unread?: boolean;
  type?: string;
}

export type NotificationListParams = NotificationQuery & PageParams;

export interface NotificationScope {
  projectId?: string;
}

export interface UnreadCountResponse {
  unread: number;
  projectId: string | null;
}

export interface MarkAllReadResponse {
  updated: number;
}

export interface WorkObjectReference {
  type: NotificationTargetType;
  id: string;
  projectId: string;
  title: string | null;
  taskId: string | null;
}

export interface OpenedNotification {
  notification: Notification;
  role: string;
  object: WorkObjectReference;
}

export function isNotificationTargetType(value: unknown): value is NotificationTargetType {
  return typeof value === 'string' && (NOTIFICATION_TARGET_TYPES as readonly string[]).includes(value);
}

export function isNotification(value: unknown): value is Notification {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || typeof v.projectId !== 'string' || typeof v.type !== 'string') return false;
  if (typeof v.title !== 'string' || typeof v.isRead !== 'boolean') return false;
  if (typeof v.target !== 'object' || v.target === null) return false;
  const target = v.target as Record<string, unknown>;
  return isNotificationTargetType(target.type) && typeof target.id === 'string';
}
