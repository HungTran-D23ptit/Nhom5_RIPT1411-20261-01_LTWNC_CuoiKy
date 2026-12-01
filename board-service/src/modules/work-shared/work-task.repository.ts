import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Collection, Document, Filter, ObjectId } from 'mongodb';
import { Connection } from 'mongoose';
import { idFilter, idToString } from '../../common/utils/id-filter';
import { TaskStore } from '../tasks/task-store.service';

/**
 * Đọc/ghi tối thiểu trên collection `tasks` (Work DB) cho các tính năng 40–46.
 * Không định nghĩa lại schema task (thuộc phần Task của nhóm) — chỉ đọc các trường
 * chung và chỉ ghi `dependsOnTaskIds`, `dueDate`, `dueDateHistory`.
 * Mọi thao tác GHI đi qua `TaskStore` của phần Task (Đạt): chạy trong transaction có khóa dự án,
 * tăng `version` của task (chống ghi đè đồng thời) và ghi `task_history`.
 */
export interface TaskRecord extends Document {
  _id: string | ObjectId;
  projectId?: string | ObjectId;
  title?: unknown;
  status?: unknown;
  assigneeId?: unknown;
  assigneeIds?: unknown;
  dueDate?: unknown;
  dependsOnTaskIds?: unknown;
  deletedAt?: Date | null;
}

export interface WorkTask {
  id: string;
  title: string | null;
  status: WorkTaskStatus;
  assigneeIds: string[];
  dueDate: Date | null;
  dependsOnTaskIds: string[];
  deleted: boolean;
}

export type WorkTaskStatus = 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';

const STATUS_ALIASES: Record<string, WorkTaskStatus> = {
  BACKLOG: 'BACKLOG',
  TODO: 'TODO',
  TO_DO: 'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  REVIEW: 'REVIEW',
  IN_REVIEW: 'REVIEW',
  DONE: 'DONE',
  COMPLETED: 'DONE',
};

export function normalizeTaskStatus(value: unknown): WorkTaskStatus {
  if (typeof value !== 'string' || !value.trim()) return 'TODO';
  return STATUS_ALIASES[value.trim().toUpperCase().replace(/[\s-]+/g, '_')] ?? 'TODO';
}

export function isDoneStatus(status: WorkTaskStatus): boolean {
  return status === 'DONE';
}

export function toWorkTask(record: TaskRecord): WorkTask {
  const assignees = new Set<string>();
  if (typeof record.assigneeId === 'string' && record.assigneeId) assignees.add(record.assigneeId);
  if (Array.isArray(record.assigneeIds)) {
    for (const value of record.assigneeIds) {
      if (typeof value === 'string' && value) assignees.add(value);
    }
  }
  const dueDate =
    record.dueDate instanceof Date && !Number.isNaN(record.dueDate.getTime())
      ? record.dueDate
      : typeof record.dueDate === 'string' && !Number.isNaN(Date.parse(record.dueDate))
        ? new Date(record.dueDate)
        : null;
  return {
    id: idToString(record._id),
    title: typeof record.title === 'string' ? record.title : null,
    status: normalizeTaskStatus(record.status),
    assigneeIds: [...assignees],
    dueDate,
    dependsOnTaskIds: Array.isArray(record.dependsOnTaskIds)
      ? [...new Set(record.dependsOnTaskIds.map((value) => idToString(value)).filter(Boolean))]
      : [],
    deleted: !!record.deletedAt,
  };
}

export interface DueDateHistoryEntry {
  previousDueDate: Date | null;
  newDueDate: Date;
  changedAt: Date;
  changedBy: string;
  reason: string;
  source: 'EXTENSION_REQUEST';
  extensionRequestId: string;
}

const TASK_PROJECTION = {
  _id: 1,
  title: 1,
  status: 1,
  assigneeId: 1,
  assigneeIds: 1,
  dueDate: 1,
  dependsOnTaskIds: 1,
  deletedAt: 1,
} as const;

@Injectable()
export class WorkTaskRepository {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Optional() private readonly store?: TaskStore,
  ) {}

  private requireStore(): TaskStore {
    if (!this.store) throw new Error('TaskStore is not available');
    return this.store;
  }

  async find(projectId: string, taskId: string): Promise<WorkTask | null> {
    const record = await this.tasks().findOne(this.taskFilter(projectId, taskId), {
      projection: TASK_PROJECTION,
    });
    return record ? toWorkTask(record) : null;
  }

  async requireActive(projectId: string, taskId: string): Promise<WorkTask> {
    const task = await this.find(projectId, taskId);
    if (!task || task.deleted) {
      throw new NotFoundException('Task was not found in this project');
    }
    return task;
  }

  /** Tất cả task của dự án (kể cả đã xóa mềm, có cờ `deleted`). */
  async listProject(projectId: string): Promise<WorkTask[]> {
    const records = await this.tasks()
      .find({ projectId: idFilter(projectId) } as Filter<TaskRecord>, {
        projection: TASK_PROJECTION,
      })
      .toArray();
    return records.map(toWorkTask);
  }

  async findMany(projectId: string, taskIds: string[]): Promise<WorkTask[]> {
    if (!taskIds.length) return [];
    const records = await this.tasks()
      .find(
        {
          projectId: idFilter(projectId),
          _id: { $in: taskIds.flatMap((id) => idFilter(id).$in) },
        } as Filter<TaskRecord>,
        { projection: TASK_PROJECTION },
      )
      .toArray();
    return records.map(toWorkTask);
  }

  /** Mục 41–43: ghi danh sách task tiền đề (qua TaskStore: tăng version + lịch sử `UPDATED`). */
  async setDependencies(
    projectId: string,
    taskId: string,
    prerequisiteIds: string[],
    actorId: string,
  ): Promise<void> {
    const store = this.requireStore();
    await store.transaction(projectId, async (session) => {
      const task = await store.get(projectId, taskId, session);
      await store.change(
        projectId,
        task,
        { action: 'UPDATED', actorId, fields: { dependsOnTaskIds: prerequisiteIds } },
        session,
      );
    });
  }

  /**
   * Đổi hạn có kiểm tra lạc quan: chỉ cập nhật khi hạn hiện tại vẫn đúng như lúc yêu cầu.
   * Trả `false` nếu hạn đã bị người khác đổi (hoặc task đã xóa).
   */
  async changeDueDate(
    projectId: string,
    taskId: string,
    expectedDueDate: Date | null,
    entry: DueDateHistoryEntry,
  ): Promise<boolean> {
    const store = this.requireStore();
    return store.transaction(projectId, async (session) => {
      const task = await store.get(projectId, taskId, session);
      const current = task.dueDate instanceof Date ? task.dueDate.getTime() : null;
      const expected = expectedDueDate ? expectedDueDate.getTime() : null;
      if (current !== expected) return false;
      // Đổi hạn qua TaskStore (tăng version + ghi task_history `UPDATED` kèm lý do gia hạn).
      const updated = await store.change(
        projectId,
        task,
        {
          action: 'UPDATED',
          actorId: entry.changedBy,
          occurredAt: entry.changedAt,
          reason: `Gia hạn đã duyệt (${entry.extensionRequestId}): ${entry.reason}`.slice(0, 1000),
          fields: { dueDate: entry.newDueDate },
          references: { extensionRequestId: { before: null, after: entry.extensionRequestId } },
        },
        session,
      );
      // Lịch sử hạn dùng cho báo cáo (hạn có hiệu lực tại lúc nộp) — cùng transaction.
      await store.tasks.updateOne(
        { _id: updated._id },
        { $push: { dueDateHistory: entry } } as never,
        { session },
      );
      return true;
    });
  }

  private taskFilter(projectId: string, taskId: string): Filter<TaskRecord> {
    return { _id: idFilter(taskId), projectId: idFilter(projectId) } as Filter<TaskRecord>;
  }

  private tasks(): Collection<TaskRecord> {
    return this.connection.collection<TaskRecord>('tasks');
  }
}
