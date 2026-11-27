import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Collection, Document, Filter, ObjectId } from 'mongodb';
import { Connection } from 'mongoose';
import { idFilter, idToString } from '../../../common/utils/id-filter';

interface TaskRecord extends Document {
  _id: string | ObjectId;
  projectId?: string | ObjectId;
  title?: string;
  status?: string;
  assigneeId?: string | null;
  assigneeIds?: string[];
  dependsOnTaskIds?: string[];
  completedAt?: Date | null;
  deletedAt?: Date | null;
}

export interface TaskSnapshot {
  id: string;
  title: string | null;
  status: string;
  assigneeIds: string[];
  dependsOnTaskIds: string[];
}

export interface DependencyState {
  taskId: string;
  status: string | null;
}

export const DONE_TASK_STATUSES: ReadonlySet<string> = new Set([
  'DONE',
  'COMPLETED',
]);

export function isDoneStatus(status: string | null | undefined): boolean {
  return !!status && DONE_TASK_STATUSES.has(status.toUpperCase());
}

@Injectable()
export class TaskReferenceService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async getTask(projectId: string, taskId: string): Promise<TaskSnapshot> {
    const task = await this.tasks().findOne(this.taskFilter(projectId, taskId));
    if (!task || task.deletedAt) {
      throw new NotFoundException('Task was not found in this project');
    }
    return this.toSnapshot(task);
  }

  async getDependencyStates(
    projectId: string,
    taskIds: string[],
  ): Promise<DependencyState[]> {
    if (taskIds.length === 0) {
      return [];
    }
    const records = await this.tasks()
      .find({
        projectId: idFilter(projectId),
        _id: { $in: taskIds.flatMap((taskId) => idFilter(taskId).$in) },
      })
      .toArray();
    const statusById = new Map(
      records.map((record) => [
        idToString(record._id),
        record.deletedAt ? null : this.normalizeStatus(record.status),
      ]),
    );
    return taskIds.map((taskId) => ({
      taskId,
      status: statusById.get(taskId) ?? null,
    }));
  }

  async setStatus(
    projectId: string,
    taskId: string,
    status: string,
    extra: Record<string, Date | string | null> = {},
  ): Promise<void> {
    const result = await this.tasks().updateOne(
      this.taskFilter(projectId, taskId),
      { $set: { status, ...extra, updatedAt: new Date() } },
    );
    if (result.matchedCount === 0) {
      throw new NotFoundException('Task was not found in this project');
    }
  }

  private toSnapshot(task: TaskRecord): TaskSnapshot {
    const assignees = new Set<string>(
      Array.isArray(task.assigneeIds)
        ? task.assigneeIds.filter(
            (value): value is string => typeof value === 'string',
          )
        : [],
    );
    if (typeof task.assigneeId === 'string' && task.assigneeId) {
      assignees.add(task.assigneeId);
    }
    return {
      id: idToString(task._id),
      title: typeof task.title === 'string' ? task.title : null,
      status: this.normalizeStatus(task.status),
      assigneeIds: [...assignees],
      dependsOnTaskIds: Array.isArray(task.dependsOnTaskIds)
        ? task.dependsOnTaskIds.map((value) => idToString(value))
        : [],
    };
  }

  private normalizeStatus(status: unknown): string {
    return typeof status === 'string' && status ? status.toUpperCase() : 'TODO';
  }

  private taskFilter(projectId: string, taskId: string): Filter<TaskRecord> {
    return { _id: idFilter(taskId), projectId: idFilter(projectId) };
  }

  private tasks(): Collection<TaskRecord> {
    return this.connection.collection<TaskRecord>('tasks');
  }
}
