import axios from 'utils/axios';
import { unwrapData, type Paginated } from 'src/features/shared/types/api';
import type {
  MarkAllReadResponse,
  Notification,
  NotificationListParams,
  NotificationScope,
  OpenedNotification,
  UnreadCountResponse,
} from './types';

/** Drop empty strings/undefined so the BE validation pipe never sees blank values. */
export function compactParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>;
}

export async function listNotifications(
  params: NotificationListParams,
  signal?: AbortSignal,
): Promise<Paginated<Notification>> {
  const { data } = await axios.get<Paginated<Notification>>('/api/notifications', {
    params: compactParams(params),
    signal,
    skipToast: true,
  });
  return unwrapData(data);
}

export async function getUnreadCount(
  scope: NotificationScope = {},
  signal?: AbortSignal,
): Promise<UnreadCountResponse> {
  const { data } = await axios.get<UnreadCountResponse>('/api/notifications/unread-count', {
    params: compactParams(scope),
    signal,
    skipToast: true,
  });
  return unwrapData(data);
}

export async function markNotificationRead(notificationId: string): Promise<Notification> {
  const { data } = await axios.patch<Notification>(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    undefined,
    { skipToast: true },
  );
  return unwrapData(data);
}

export async function markAllNotificationsRead(scope: NotificationScope = {}): Promise<MarkAllReadResponse> {
  const { data } = await axios.patch<MarkAllReadResponse>('/api/notifications/read-all', undefined, {
    params: compactParams(scope),
    skipToast: true,
  });
  return unwrapData(data);
}

export async function openNotification(notificationId: string): Promise<OpenedNotification> {
  const { data } = await axios.post<OpenedNotification>(
    `/api/notifications/${encodeURIComponent(notificationId)}/open`,
    undefined,
    { skipToast: true },
  );
  return unwrapData(data);
}
