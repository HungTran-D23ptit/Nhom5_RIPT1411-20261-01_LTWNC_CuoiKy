import dayjs from 'dayjs';

export function currentUserId(user) {
  return user?.id || user?._id || null;
}

export function formatDuration(totalSeconds = 0) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}g ${String(m).padStart(2, '0')}p`;
  if (m > 0) return `${m}p ${String(sec).padStart(2, '0')}s`;
  return `${sec}s`;
}

export function formatClock(totalSeconds = 0) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export function formatDateTime(value) {
  return value ? dayjs(value).format('HH:mm, DD/MM/YYYY') : '—';
}

export function formatDate(value) {
  return value ? dayjs(value).format('DD/MM/YYYY') : '—';
}

/** Trạng thái task backend -> nhóm trạng thái của PlaneStatusIcon. */
export const STATUS_GROUP = {
  BACKLOG: 'backlog',
  TODO: 'unstarted',
  IN_PROGRESS: 'started',
  REVIEW: 'review',
  DONE: 'completed',
};

export const STATUS_LABEL = {
  BACKLOG: 'Backlog',
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  REVIEW: 'In Review',
  DONE: 'Done',
};

// Kiểu nút theo Plane (h-7, bo 6px, chữ 12px).
export const buttonClass = {
  primary:
    'inline-flex h-7 items-center justify-center gap-1.5 rounded-md bg-[#3f76ff] px-3 text-xs font-medium text-white transition-colors hover:bg-[#2b64f3] disabled:cursor-not-allowed disabled:opacity-50',
  neutral:
    'inline-flex h-7 items-center justify-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs font-medium text-[#334155] transition-colors hover:bg-[#f1f5f9] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#cbd5e1] dark:hover:bg-[#1e293b]',
  danger:
    'inline-flex h-7 items-center justify-center gap-1.5 rounded-md bg-[#ef4444] px-3 text-xs font-medium text-white transition-colors hover:bg-[#dc2626] disabled:cursor-not-allowed disabled:opacity-50',
  ghost:
    'inline-flex h-7 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-[#475569] transition-colors hover:bg-[#f1f5f9] disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#94a3b8] dark:hover:bg-[#1e293b]',
  icon: 'inline-flex size-6 items-center justify-center rounded text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a] disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-[#f8fafc]',
};

export const inputClass =
  'w-full rounded-md border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs text-[#0f172a] outline-none transition-colors placeholder:text-[#94a3b8] focus:border-[#3f76ff] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-[#f8fafc]';

export const selectClass =
  'h-7 rounded-md border border-[#e2e8f0] bg-white px-2 text-xs text-[#0f172a] outline-none focus:border-[#3f76ff] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-[#f8fafc]';
