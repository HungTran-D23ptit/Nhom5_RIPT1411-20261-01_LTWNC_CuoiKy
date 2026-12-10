import { getProjectPersonalProgressApi } from 'api/board.api';
import { unwrapData } from 'src/features/shared/types/api';

export const PROJECT_PROGRESS_ROUTE = '/projects/:projectId/progress';
export const projectProgressPath = (projectId) => `/projects/${encodeURIComponent(projectId)}/progress`;
export const canViewProjectProgress = (role) => role === 'OWNER' || role === 'MEMBER' || role === 'VIEWER';
export const canFetchPersonalProgress = (role) => role === 'OWNER' || role === 'MEMBER';

export const PROGRESS_COUNTS = [
  ['totalTasks', 'Tổng được giao'],
  ['todo', 'Chưa bắt đầu'],
  ['inProgress', 'Đang làm'],
  ['review', 'Chờ duyệt'],
  ['done', 'Hoàn thành'],
  ['openTasks', 'Còn mở'],
  ['overdueTasks', 'Quá hạn'],
];

export const PROGRESS_STATUSES = [
  {
    key: 'todo',
    label: 'Chưa bắt đầu',
    color: '#f59e0b',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  {
    key: 'inProgress',
    label: 'Đang làm',
    color: '#3f76ff',
    dotClass: 'bg-blue-500',
    badgeClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
  {
    key: 'review',
    label: 'Chờ duyệt',
    color: '#8b5cf6',
    dotClass: 'bg-violet-500',
    badgeClass: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  },
  {
    key: 'done',
    label: 'Hoàn thành',
    color: '#10b981',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
];

const percentage = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });
const timestamp = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export const formatCompletionRate = ({ totalTasks, completionRate }) =>
  totalTasks === 0 ? '—' : percentage.format(completionRate / 100);

export const formatPercentShare = (count, total) =>
  total > 0 ? percentage.format(count / total) : '0%';

export const formatProgressTime = (generatedAt) => timestamp.format(new Date(generatedAt));

export const progressId = (id) => typeof id === 'string' && /^[\da-f]{24}$/i.test(id) ? id.toLowerCase() : id;

export function buildStatusSegments(counts) {
  return PROGRESS_STATUSES.map(({ key, label, color }) => ({
    id: key,
    name: label,
    color,
    value: counts?.[key] ?? 0,
  }));
}

const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

function isMemberProgress(member) {
  return typeof member?.userId === 'string' && member.userId.length > 0 &&
    PROGRESS_COUNTS.every(([key]) => isCount(member[key])) &&
    Number.isFinite(member.completionRate) && member.completionRate >= 0 && member.completionRate <= 100;
}

export async function readProjectProgress(projectId, userId, signal) {
  const response = await getProjectPersonalProgressApi(projectId, { signal });
  const data = unwrapData(response.data);
  const matchesProject = progressId(data?.projectId) === progressId(projectId);
  const hasTimestamp = typeof data?.generatedAt === 'string' && Number.isFinite(Date.parse(data.generatedAt));
  const validProgress = isMemberProgress(data?.member) && progressId(data.member.userId) === progressId(userId);

  if (!matchesProject || !hasTimestamp || !validProgress) {
    throw new Error('Phản hồi tiến độ không hợp lệ');
  }
  return data;
}
