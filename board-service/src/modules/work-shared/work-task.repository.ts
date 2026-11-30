import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Collection, Document, Filter, ObjectId } from 'mongodb';
import { Connection } from 'mongoose';
import { idFilter, idToString } from '../../common/utils/id-filter';

/**
 * Đọc/ghi tối thiểu trên collection `tasks` (Work DB) cho các tính năng 40–46.
 * Không định nghĩa lại schema task (thuộc phần Task của nhóm) — chỉ đọc các trường
 * chung và chỉ ghi `dependsOnTaskIds`, `dueDate`, `dueDateHistory`, `updatedAt`.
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
  constructor(@InjectConnection() private readonly connection: Connection) {}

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

  async setDependencies(projectId: string, taskId: string, prerequisiteIds: string[]): Promise<void> {
    const result = await this.tasks().updateOne(
      { ...this.taskFilter(projectId, taskId), deletedAt: null } as Filter<TaskRecord>,
      { $set: { dependsOnTaskIds: prerequisiteIds, updatedAt: new Date() } },
    );
    if (result.matchedCount === 0) {
      throw new NotFoundException('Task was not found in this project');
    }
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
    const result = await this.tasks().updateOne(
      {
        ...this.taskFilter(projectId, taskId),
        deletedAt: null,
        dueDate: expectedDueDate,
      } as Filter<TaskRecord>,
      {
        $set: { dueDate: entry.newDueDate, updatedAt: entry.changedAt },
        $push: { dueDateHistory: entry },
      } as never,
    );
    return result.modifiedCount === 1;
  }

  private taskFilter(projectId: string, taskId: string): Filter<TaskRecord> {
    return { _id: idFilter(taskId), projectId: idFilter(projectId) } as Filter<TaskRecord>;
  }

  private tasks(): Collection<TaskRecord> {
    return this.connection.collection<TaskRecord>('tasks');
  }
}
