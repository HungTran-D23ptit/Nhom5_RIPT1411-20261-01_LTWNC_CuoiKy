import type { AnalysisTask, TaskPriority, TaskStatus } from './analysis.calculator';
import { TASK_PRIORITIES } from './analysis.calculator';

/**
 * Adapter đọc dữ liệu thật của Board (Work DB `ptit_groupwork_work`) theo contract hiện có:
 * - `tasks`: { _id, projectId, title?, status?, priority?, dueDate?, createdAt?, assigneeId?, assigneeIds?, cancelled?, deletedAt? }
 *   (board-service `TaskReferenceService` chuẩn hóa status thiếu thành `TODO`, nộp chuyển `REVIEW`, duyệt chuyển `DONE`).
 * - `task_results`: { taskId, projectId, attempt, submittedBy, status: PENDING | APPROVED | CHANGES_REQUESTED, review?: { reviewedAt }, createdAt }.
 *
 * Quy tắc đã chốt cho phân hệ Analytics:
 * - Mỗi task chỉ có MỘT người phụ trách. Task có nhiều hơn 1 người (hợp `assigneeId` + `assigneeIds`) hoặc chưa gán
 *   bị loại khỏi snapshot và ghi vào `dataQuality.sourceExcludedTasks` (không tự chọn người hộ).
 * - Board chưa lưu lịch sử hạn theo lần nộp: hạn áp dụng của lần nộp = `task.dueDate` hiện tại và cờ
 *   `dueHistoryUnavailable = true` được ghi vào snapshot để người đọc biết gia hạn sau đó có thể ảnh hưởng kết quả.
 * - Không suy diễn mốc thiếu: DONE không có lần nộp APPROVED thì không có `approvedSubmission`; `approvedAt` chỉ lấy từ
 *   `review.reviewedAt` tường minh.
 */

export const SOURCE_EXCLUSION_REASONS = [
  'MULTIPLE_ASSIGNEES',
  'UNASSIGNED',
  'MISSING_DUE_DATE',
  'UNSUPPORTED_STATUS',
  'INVALID_RECORD',
] as const;
export type SourceExclusionReason = (typeof SOURCE_EXCLUSION_REASONS)[number];

export interface SourceExcludedTask {
  taskId: string;
  reason: SourceExclusionReason;
}

export interface SourceDataQuality {
  sourceExcludedCount: number;
  sourceExcludedTasks: SourceExcludedTask[];
  dueHistoryUnavailable: boolean;
}

export interface TaskSourceResult {
  tasks: AnalysisTask[];
  sourceQuality?: SourceDataQuality;
}

export interface WorkTaskRecord {
  _id?: unknown;
  title?: unknown;
  status?: unknown;
  priority?: unknown;
  dueDate?: unknown;
  createdAt?: unknown;
  assigneeId?: unknown;
  assigneeIds?: unknown;
  cancelled?: unknown;
}

export interface WorkTaskResultRecord {
  taskId?: unknown;
  attempt?: unknown;
  status?: unknown;
  createdAt?: unknown;
  review?: { reviewedAt?: unknown } | null;
}

const STATUS_MAP: Record<string, TaskStatus> = {
  BACKLOG: 'BACKLOG',
  TODO: 'TODO',
  TO_DO: 'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  REVIEW: 'IN_REVIEW',
  IN_REVIEW: 'IN_REVIEW',
  DONE: 'DONE',
  COMPLETED: 'DONE',
};

const MAX_TITLE_LENGTH = 300;

export function idToString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (value && typeof (value as { toHexString?: unknown }).toHexString === 'function') {
    return (value as { toHexString(): string }).toHexString();
  }
  if (value !== null && value !== undefined && typeof (value as object).toString === 'function') {
    const text = String(value);
    return text === '[object Object]' ? '' : text.trim();
  }
  return '';
}

function toIso(value: unknown): string | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? undefined : new Date(ms).toISOString();
  }
  return undefined;
}

function normalizeStatus(value: unknown): TaskStatus | null {
  // Board coi status thiếu là TODO (TaskReferenceService.normalizeStatus).
  if (value === undefined || value === null || value === '') return 'TODO';
  if (typeof value !== 'string') return null;
  return STATUS_MAP[value.trim().toUpperCase().replace(/[\s-]+/g, '_')] ?? null;
}

function normalizePriority(value: unknown): TaskPriority | undefined {
  if (typeof value !== 'string') return undefined;
  const upper = value.trim().toUpperCase();
  return (TASK_PRIORITIES as readonly string[]).includes(upper) ? (upper as TaskPriority) : undefined;
}

function collectAssignees(task: WorkTaskRecord): string[] {
  const ids = new Set<string>();
  if (typeof task.assigneeId === 'string' && task.assigneeId.trim()) ids.add(task.assigneeId.trim());
  if (Array.isArray(task.assigneeIds)) {
    for (const value of task.assigneeIds) {
      const id = idToString(value);
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

function latestResult(
  results: WorkTaskResultRecord[] | undefined,
  status: 'PENDING' | 'APPROVED',
): WorkTaskResultRecord | undefined {
  let best: WorkTaskResultRecord | undefined;
  for (const result of results ?? []) {
    if (result.status !== status || !toIso(result.createdAt)) continue;
    const attempt = typeof result.attempt === 'number' ? result.attempt : -1;
    const bestAttempt = best && typeof best.attempt === 'number' ? best.attempt : -1;
    if (!best || attempt > bestAttempt) best = result;
  }
  return best;
}

export function mapWorkTasks(
  rawTasks: readonly WorkTaskRecord[],
  rawResults: readonly WorkTaskResultRecord[],
): TaskSourceResult {
  const resultsByTask = new Map<string, WorkTaskResultRecord[]>();
  for (const result of rawResults) {
    const taskId = idToString(result?.taskId);
    if (!taskId) continue;
    const list = resultsByTask.get(taskId) ?? [];
    list.push(result);
    resultsByTask.set(taskId, list);
  }

  const tasks: AnalysisTask[] = [];
  const excluded: SourceExcludedTask[] = [];
  const seen = new Set<string>();

  for (const record of rawTasks) {
    const id = idToString(record?._id);
    if (!id || id.length > 120 || seen.has(id)) {
      if (id) excluded.push({ taskId: id.slice(0, 120), reason: 'INVALID_RECORD' });
      continue;
    }
    seen.add(id);

    const status = normalizeStatus(record.status);
    if (!status) {
      excluded.push({ taskId: id, reason: 'UNSUPPORTED_STATUS' });
      continue;
    }
    const assignees = collectAssignees(record);
    if (assignees.length > 1) {
      excluded.push({ taskId: id, reason: 'MULTIPLE_ASSIGNEES' });
      continue;
    }
    if (assignees.length === 0 || assignees[0].length > 120) {
      excluded.push({ taskId: id, reason: 'UNASSIGNED' });
      continue;
    }
    const dueAt = toIso(record.dueDate);
    if (!dueAt) {
      excluded.push({ taskId: id, reason: 'MISSING_DUE_DATE' });
      continue;
    }

    const title =
      typeof record.title === 'string' && record.title.trim()
        ? record.title.trim().slice(0, MAX_TITLE_LENGTH)
        : undefined;
    const priority = normalizePriority(record.priority);
    const createdAt = toIso(record.createdAt);
    const results = resultsByTask.get(id);

    const task: AnalysisTask = {
      id,
      ...(title ? { title } : {}),
      ...(priority ? { priority } : {}),
      assigneeId: assignees[0],
      status,
      dueAt,
      ...(createdAt ? { createdAt } : {}),
      ...(record.cancelled === true ? { cancelled: true } : {}),
    };

    if (status === 'IN_REVIEW') {
      const pending = latestResult(results, 'PENDING');
      const submittedAt = pending ? toIso(pending.createdAt) : undefined;
      if (submittedAt) task.currentSubmission = { submittedAt, dueAt };
    } else if (status === 'DONE') {
      const approved = latestResult(results, 'APPROVED');
      const submittedAt = approved ? toIso(approved.createdAt) : undefined;
      if (submittedAt) {
        const approvedAt = toIso(approved?.review?.reviewedAt);
        task.approvedSubmission = { submittedAt, dueAt, ...(approvedAt ? { approvedAt } : {}) };
      }
    }

    tasks.push(task);
  }

  return {
    tasks,
    sourceQuality: {
      sourceExcludedCount: excluded.length,
      sourceExcludedTasks: excluded,
      dueHistoryUnavailable: true,
    },
  };
}
