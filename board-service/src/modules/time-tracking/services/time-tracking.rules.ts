import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ProjectAccessContext } from '../../../common/access/project-access.types';
import { WorkTask } from '../../work-shared/work-task.repository';
import { isContributor, isManager } from '../../work-shared/work-policy';

export interface TimeEntryLike {
  userId: string;
  startedAt: Date;
  endedAt: Date | null;
  durationSeconds: number | null;
}

/** Chỉ người phụ trách task (Owner hoặc Member) mới bấm giờ; task đã Done thì không bấm nữa. */
export function assertCanStartTimer(task: WorkTask, access: ProjectAccessContext): void {
  if (!isContributor(access)) {
    throw new ForbiddenException('Viewer cannot track time');
  }
  if (!task.assigneeIds.includes(access.userId)) {
    throw new ForbiddenException('Only the task assignee can track time on this task');
  }
  if (task.status === 'DONE') {
    throw new ConflictException('Task is already done');
  }
}

export function durationSeconds(startedAt: Date, endedAt: Date): number {
  return Math.max(0, Math.floor((endedAt.getTime() - startedAt.getTime()) / 1000));
}

/** Thời lượng hiệu lực: phiên đã dừng dùng durationSeconds, phiên đang chạy tính tới `now`. */
export function effectiveSeconds(entry: TimeEntryLike, now: Date): number {
  if (entry.endedAt && typeof entry.durationSeconds === 'number') return entry.durationSeconds;
  return durationSeconds(entry.startedAt, now);
}

export interface TimeSummary {
  totalSeconds: number;
  entryCount: number;
  runningCount: number;
  byUser: { userId: string; totalSeconds: number; entryCount: number; running: boolean }[];
}

export function summarizeEntries(entries: TimeEntryLike[], now: Date): TimeSummary {
  const byUser = new Map<string, { userId: string; totalSeconds: number; entryCount: number; running: boolean }>();
  let totalSeconds = 0;
  let runningCount = 0;
  for (const entry of entries) {
    const seconds = effectiveSeconds(entry, now);
    const running = !entry.endedAt;
    totalSeconds += seconds;
    if (running) runningCount += 1;
    const row = byUser.get(entry.userId) ?? { userId: entry.userId, totalSeconds: 0, entryCount: 0, running: false };
    row.totalSeconds += seconds;
    row.entryCount += 1;
    row.running = row.running || running;
    byUser.set(entry.userId, row);
  }
  return {
    totalSeconds,
    entryCount: entries.length,
    runningCount,
    byUser: [...byUser.values()].sort((a, b) => b.totalSeconds - a.totalSeconds),
  };
}

/** Người xem danh sách phiên: mọi thành viên dự án. Xóa phiên: chính chủ hoặc Owner. */
export function assertCanDeleteEntry(entry: TimeEntryLike, access: ProjectAccessContext): void {
  if (!entry.endedAt) {
    throw new ConflictException('Stop the running timer before deleting it');
  }
  if (entry.userId !== access.userId && !isManager(access)) {
    throw new ForbiddenException('You can only delete your own time entries');
  }
}
