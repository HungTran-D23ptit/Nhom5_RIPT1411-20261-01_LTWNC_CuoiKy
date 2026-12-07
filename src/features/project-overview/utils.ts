import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import type { Activity } from 'src/features/activity/types';
import { deepLinkForTarget } from 'src/features/notifications/utils';
import type { ProjectAlert } from './types';

dayjs.extend(utc);
dayjs.extend(timezone);

const vietnamTimeZone = 'Asia/Ho_Chi_Minh';
const percent = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });

export const formatPercent = (rate: number) => percent.format(rate / 100);

export const formatDueDate = (value: string) => dayjs(value).tz(vietnamTimeZone).format('DD/MM');

export const formatWindowEnd = (calendarDate: string) => dayjs(calendarDate).format('DD/MM');

export function overdueLabel(dueDate: string, asOf: string | Date) {
  const days = Math.ceil((dayjs(asOf).valueOf() - dayjs(dueDate).valueOf()) / 86_400_000);
  return `Trễ ${days} ngày`;
}

export function dueSoonLabel(dueDate: string, asOf: string | Date) {
  const due = dayjs(dueDate).tz(vietnamTimeZone).startOf('day');
  const today = dayjs(asOf).tz(vietnamTimeZone).startOf('day');
  const days = due.diff(today, 'day');
  if (days === 0) return 'Hôm nay';
  if (days === 1) return 'Ngày mai';
  return `Còn ${days} ngày`;
}

const taskLink = (projectId: string, taskId: string) =>
  `/projects/${encodeURIComponent(projectId)}/kanban?${new URLSearchParams({ task: taskId })}`;

export function alertLink(projectId: string, alert: ProjectAlert) {
  if (alert.type === 'REQUIREMENT_WITHOUT_TASK') {
    return `/projects/requirements?${new URLSearchParams({ projectId })}`;
  }
  return taskLink(projectId, alert.taskId);
}

export function activityLink(projectId: string, activity: Activity) {
  const { entityType, entityId, metadata } = activity;
  if (entityType === 'TASK_RESULT') {
    const taskId = metadata?.taskId;
    return typeof taskId === 'string' && taskId ? taskLink(projectId, taskId) : null;
  }
  if (!entityId) return null;
  if (entityType === 'TASK') return taskLink(projectId, entityId);
  if (entityType === 'EVIDENCE' || entityType === 'DOCUMENT' || entityType === 'REQUIREMENT') {
    return deepLinkForTarget(encodeURIComponent(projectId), { type: entityType, id: entityId, taskId: null });
  }
  return null;
}

export function alertKey(alert: ProjectAlert) {
  return `${alert.type}:${alert.type === 'REQUIREMENT_WITHOUT_TASK' ? alert.requirementId : alert.taskId}`;
}

export function mergeAlerts(existing: ProjectAlert[], incoming: ProjectAlert[]) {
  return [...new Map([...existing, ...incoming].map((item) => [alertKey(item), item])).values()];
}
