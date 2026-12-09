import type { StatusGroup } from './types';

export const CARDS_PER_COLUMN = 30;
export const MAX_COLUMNS = 50;
export const MAX_COLUMN_NAME_LENGTH = 100;

export const STATUS_GROUPS = {
  TODO: { label: 'Cần làm', color: 'amber', description: 'Công việc chưa bắt đầu.' },
  IN_PROGRESS: { label: 'Đang làm', color: 'blue', description: 'Công việc đang được thực hiện.' },
  REVIEW: { label: 'Chờ duyệt', color: 'purple', description: 'Kết quả đã nộp và đang chờ Owner duyệt.' },
  DONE: { label: 'Hoàn thành', color: 'emerald', description: 'Công việc đã hoàn tất.' },
} satisfies Record<StatusGroup, { label: string; color: string; description: string }>;

const vietnamDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function taskCalendarDay(value: Date | string = new Date()): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = typeof value === 'string' ? new Date(value) : value;
  if (!Number.isFinite(date.getTime())) return '';
  const parts = Object.fromEntries(vietnamDay.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function daysUntilDue(date: string, now = new Date()) {
  return (Date.parse(date) - Date.parse(taskCalendarDay(now))) / 86_400_000;
}
