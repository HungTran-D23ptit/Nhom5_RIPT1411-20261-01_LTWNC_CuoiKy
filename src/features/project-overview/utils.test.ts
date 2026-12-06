import { describe, expect, it } from 'vitest';
import type { Activity } from 'src/features/activity/types';
import { overviewErrorMessage } from './errors';
import type { ProjectAlert } from './types';
import { activityLink, alertLink, dueSoonLabel, formatDueDate, formatPercent, mergeAlerts, overdueLabel } from './utils';

const event = {
  id: 'activity-1', eventId: 'event-1', source: 'WORK', projectId: 'project-1',
  actorId: 'member-1', actorName: null, action: 'TASK_RESULT_SUBMITTED', entityType: 'TASK_RESULT',
  entityId: 'result-1', metadata: { taskId: 'task-1' }, occurredAt: '', recordedAt: '', summary: '',
} satisfies Activity;

describe('project overview formatting and links', () => {
  it('rounds only the displayed percentage', () => {
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(37.54)).toBe('37,5%');
  });

  it('calculates lateness by elapsed time and upcoming deadlines by the Vietnamese calendar', () => {
    const now = '2026-12-06T16:59:00Z';
    expect(overdueLabel('2026-12-06T16:58:00Z', now)).toBe('Trễ 1 ngày');
    expect(overdueLabel('2026-12-05T16:58:00Z', now)).toBe('Trễ 2 ngày');
    expect(dueSoonLabel('2026-12-06T16:59:30Z', now)).toBe('Hôm nay');
    expect(dueSoonLabel('2026-12-06T17:00:00Z', now)).toBe('Ngày mai');
    expect(dueSoonLabel('2026-12-07T17:00:00Z', now)).toBe('Còn 2 ngày');
    expect(formatDueDate('2026-12-06T17:00:00Z')).toBe('07/12');
  });

  it('links results to their task ID and keeps the project in every link', () => {
    expect(activityLink('project-1', event)).toBe('/projects/project-1/kanban?task=task-1');
    expect(activityLink('project-1', { ...event, metadata: {} })).toBeNull();
    expect(activityLink('project-1', { ...event, entityType: 'EVIDENCE', entityId: 'file-1' })).toBe('/projects/project-1/evidence?evidence=file-1');
    expect(activityLink('project-1', { ...event, entityType: 'DOCUMENT', entityId: 'doc-1' })).toBe('/projects/project-1/documents?document=doc-1');
    expect(activityLink('project-1', { ...event, entityType: 'MEMBER' })).toBeNull();
    const requirement = { type: 'REQUIREMENT_WITHOUT_TASK', requirementId: 'req-1', title: null } as const;
    expect(alertLink('project-1', requirement)).toBe('/projects/requirements?projectId=project-1');
  });

  it('de-duplicates overlapping pages while retaining alerts of different types for one task', () => {
    const overdue = { type: 'OVERDUE', taskId: 'task-1', title: null, status: 'REVIEW', code: null, assigneeIds: [], dueDate: null } satisfies ProjectAlert;
    const blocked = { ...overdue, type: 'BLOCKED', blockedByTaskIds: ['task-2'], unresolvedDependencyCount: 0 } satisfies ProjectAlert;
    expect(mergeAlerts([overdue], [overdue, blocked])).toEqual([overdue, blocked]);
  });
});

describe('project overview error messages', () => {
  it.each([
    [{ status: 401 }, 'Phiên đăng nhập'],
    [{ statusCode: 404, message: 'Not Found' }, 'Không tìm thấy dự án'],
    [{ response: { status: 503 } }, 'Dịch vụ tạm thời'],
    [{ status: 504 }, 'Máy chủ phản hồi quá chậm'],
    [{ code: 'ERR_NETWORK' }, 'VITE_API_URL'],
  ])('handles the error shape %j', (error, message) => {
    expect(overviewErrorMessage(error, 'dashboard')).toContain(message);
  });

  it('describes access denial for the affected section', () => {
    const error = { statusCode: 403, message: 'Forbidden' };
    expect(overviewErrorMessage(error, 'dashboard')).toContain('quyền xem thống kê');
    expect(overviewErrorMessage(error, 'alerts')).toContain('quyền xem cảnh báo');
    expect(overviewErrorMessage(error, 'activity')).toContain('quyền xem nhật ký');
  });
});
