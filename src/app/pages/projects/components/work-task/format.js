import dayjs from 'dayjs';

export function currentUserId(user) {
  return user?.id || user?._id || null;
}

export function formatDateTime(value) {
  return value ? dayjs(value).format('HH:mm, DD/MM/YYYY') : '—';
}

export function formatDate(value) {
  return value ? dayjs(value).format('DD/MM/YYYY') : '—';
}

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
