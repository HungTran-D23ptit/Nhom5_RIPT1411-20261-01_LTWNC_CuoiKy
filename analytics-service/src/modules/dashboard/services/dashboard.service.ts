import {
  GatewayTimeoutException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, mongo, Types } from 'mongoose';
import {
  CompletedLateTaskSummary,
  DashboardStats,
  MemberTaskStats,
  OverdueTaskSummary,
  TaskStatusCounts,
} from '../dtos/dashboard-stats.dto';

const DAY_MS = 24 * 60 * 60 * 1000;
const STATUS_BUCKETS = {
  TODO: 'todo',
  IN_PROGRESS: 'inProgress',
  REVIEW: 'review',
  DONE: 'done',
} as const satisfies Record<string, keyof TaskStatusCounts>;

type TaskStatus = keyof typeof STATUS_BUCKETS;

interface DashboardTask {
  _id: string | Types.ObjectId;
  title?: string;
  status?: string;
  dueDate?: Date | null;
  completedAt?: Date | null;
  assigneeId?: string | null;
  assigneeIds?: string[];
}

@Injectable()
export class DashboardService {
  constructor(@InjectConnection('work') private readonly connection: Connection) {}

  async getDashboard(projectId: string): Promise<DashboardStats> {
    const now = new Date();
    const projectIds = Types.ObjectId.isValid(projectId)
      ? [projectId, new Types.ObjectId(projectId)]
      : [projectId];
    const tasksByStatus: TaskStatusCounts = {
      todo: 0,
      inProgress: 0,
      review: 0,
      done: 0,
    };
    const overdueTasks: OverdueTaskSummary[] = [];
    const completedLateTasks: CompletedLateTaskSummary[] = [];
    const members = new Map<string, MemberTaskStats>();
    let totalTasks = 0;

    if (!this.connection?.db) {
      throw new ServiceUnavailableException('Work database is unavailable');
    }

    const tasks = this.connection.db.collection('tasks').aggregate<DashboardTask>(
      [
        { $match: { projectId: { $in: projectIds }, deletedAt: null } },
        {
          $project: {
            title: 1,
            status: 1,
            dueDate: 1,
            completedAt: 1,
            assigneeId: 1,
            assigneeIds: 1,
          },
        },
      ],
      { maxTimeMS: 1500 },
    );

    try {
      for await (const task of tasks) {
        const status = this.normalizeStatus(task.status);
        const done = status === 'DONE';
        totalTasks += 1;
        tasksByStatus[STATUS_BUCKETS[status]] += 1;

        const assigneeIds = this.getAssigneeIds(task);
        const dueDate = task.dueDate instanceof Date ? task.dueDate : null;
        const completedAt = task.completedAt instanceof Date ? task.completedAt : null;
        const overdue = status !== 'DONE' && dueDate !== null && dueDate < now;
        const completedLate =
          done && dueDate !== null && completedAt !== null && completedAt > dueDate;

        if (dueDate !== null && (overdue || completedLate)) {
          const summary = {
            taskId: String(task._id),
            title: typeof task.title === 'string' ? task.title : '',
            dueDate: dueDate.toISOString(),
            assigneeIds,
          };
          if (status !== 'DONE' && overdue) {
            overdueTasks.push({
              ...summary,
              status,
              daysOverdue: Math.ceil((now.getTime() - dueDate.getTime()) / DAY_MS),
            });
          } else if (completedAt !== null) {
            completedLateTasks.push({
              ...summary,
              completedAt: completedAt.toISOString(),
              daysLate: Math.ceil((completedAt.getTime() - dueDate.getTime()) / DAY_MS),
            });
          }
        }

        for (const userId of assigneeIds) {
          const member = members.get(userId) ?? {
            userId,
            total: 0,
            done: 0,
            overdue: 0,
            completedLate: 0,
          };
          member.total += 1;
          member.done += Number(done);
          member.overdue += Number(overdue);
          member.completedLate += Number(completedLate);
          members.set(userId, member);
        }
      }
    } catch (error) {
      if (
        error instanceof mongo.MongoOperationTimeoutError ||
        (error instanceof mongo.MongoServerError && error.code === 50)
      ) {
        throw new GatewayTimeoutException('Work database query timed out');
      }
      if (
        error instanceof mongo.MongoNetworkError ||
        error instanceof mongo.MongoServerSelectionError
      ) {
        throw new ServiceUnavailableException('Work database is unavailable');
      }
      throw error;
    }

    return {
      projectId,
      generatedAt: now.toISOString(),
      totalTasks,
      tasksByStatus,
      overdueTasks: { count: overdueTasks.length, tasks: overdueTasks },
      completedLateTasks: { count: completedLateTasks.length, tasks: completedLateTasks },
      completionRate: totalTasks === 0 ? 0 : (tasksByStatus.done / totalTasks) * 100,
      tasksByMember: [...members.values()].sort((a, b) => a.userId.localeCompare(b.userId)),
    };
  }

  private normalizeStatus(status: unknown): TaskStatus {
    const normalized = typeof status === 'string' ? status.toUpperCase() : '';
    switch (normalized) {
      case 'DONE':
      case 'COMPLETED':
        return 'DONE';
      case 'IN_PROGRESS':
      case 'REVIEW':
        return normalized;
      default:
        return 'TODO';
    }
  }

  private getAssigneeIds(task: DashboardTask): string[] {
    const ids = Array.isArray(task.assigneeIds) ? task.assigneeIds : [];
    const assignees = [...ids, task.assigneeId].filter(
      (id): id is string => typeof id === 'string' && id.length > 0,
    );
    return [...new Set(assignees)];
  }
}
