import { getProjectPersonalProgressApi, getProjectTeamProgressApi } from 'api/board.api';
import { unwrapData } from 'src/features/shared/types/api';
import { isProjectRole } from 'src/features/shared/types/project';

export const PROJECT_PROGRESS_ROUTE = '/projects/:projectId/progress';
export const projectProgressPath = (projectId) => `/projects/${encodeURIComponent(projectId)}/progress`;
export const canViewProjectProgress = (role) => role === 'OWNER' || role === 'MEMBER';

export const PROGRESS_COUNTS = [
  ['totalTasks', 'Tổng được giao'],
  ['todo', 'Chưa bắt đầu'],
  ['inProgress', 'Đang làm'],
  ['review', 'Chờ duyệt'],
  ['done', 'Hoàn thành'],
  ['openTasks', 'Còn mở'],
  ['overdueTasks', 'Quá hạn'],
];

const percentage = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });
const timestamp = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export const formatCompletionRate = ({ totalTasks, completionRate }) =>
  totalTasks === 0 ? '—' : percentage.format(completionRate / 100);

export const formatProgressTime = (generatedAt) => timestamp.format(new Date(generatedAt));

// Board canonicalizes legacy ObjectId values but keeps other string IDs as provided.
export const progressId = (id) => typeof id === 'string' && /^[\da-f]{24}$/i.test(id) ? id.toLowerCase() : id;

const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

function isMemberProgress(member) {
  return typeof member?.userId === 'string' && member.userId.length > 0 &&
    PROGRESS_COUNTS.every(([key]) => isCount(member[key])) &&
    Number.isFinite(member.completionRate) && member.completionRate >= 0 && member.completionRate <= 100;
}

export async function readProjectProgress(projectId, userId, role, signal) {
  const team = role === 'OWNER';
  const request = team ? getProjectTeamProgressApi : getProjectPersonalProgressApi;
  const response = await request(projectId, { signal });
  const data = unwrapData(response.data);
  const matchesProject = progressId(data?.projectId) === progressId(projectId);
  const hasTimestamp = typeof data?.generatedAt === 'string' && Number.isFinite(Date.parse(data.generatedAt));
  const validProgress = team
    ? Array.isArray(data?.members) && isCount(data.unassignedTaskCount) &&
      data.members.every((member) => isMemberProgress(member) && isProjectRole(member.role))
    : isMemberProgress(data?.member) && progressId(data.member.userId) === progressId(userId);

  if (!matchesProject || !hasTimestamp || !validProgress) {
    throw new Error('Phản hồi tiến độ không hợp lệ');
  }
  return data;
}
