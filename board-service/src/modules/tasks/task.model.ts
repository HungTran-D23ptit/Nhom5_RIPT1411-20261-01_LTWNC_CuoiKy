import { Document, ObjectId } from 'mongodb';
import { idToString } from '../../common/utils/id-filter';

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
  NONE = 'NONE',
}

export interface TaskRecord extends Document {
  _id: string | ObjectId;
  projectId: string | ObjectId;
  code?: string | null;
  title?: string;
  description?: string;
  priority?: TaskPriority;
  status?: string;
  assigneeId?: string | ObjectId | null;
  assigneeIds?: (string | ObjectId)[];
  dependsOnTaskIds?: (string | ObjectId)[];
  requirementId?: string | ObjectId | null;
  requirementIds?: (string | ObjectId)[];
  version?: number | null;
  startDate?: Date | null;
  dueDate?: Date | null;
  completedAt?: Date | null;
  approvedAt?: Date | null;
  approvedBy?: string | null;
  completedByUserId?: string | null;
  createdBy?: string | ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
  assignedAt?: Date | null;
  deletedAt?: Date | null;
  deletedBy?: string | null;
}

export type TaskAction =
  | 'CREATED'
  | 'UPDATED'
  | 'ASSIGNED'
  | 'REASSIGNED'
  | 'DELETED'
  | 'REOPENED'
  | 'RESULT_SUBMITTED'
  | 'RESULT_APPROVED'
  | 'RESULT_CHANGES_REQUESTED'
  | 'EVIDENCE_ATTACHED'
  | 'EVIDENCE_REPLACED'
  | 'REQUIREMENT_LINKED';

export type TaskChanges = Record<string, { before: unknown; after: unknown }>;

export interface TaskHistoryRecord {
  projectId: string;
  taskId: string;
  version: number;
  action: TaskAction;
  actorId: string;
  occurredAt: Date;
  changes: TaskChanges;
  reason: string | null;
}

export function taskStatus(status?: string | null): string {
  return status?.toUpperCase() || 'TODO';
}

export function isDoneStatus(status?: string | null): boolean {
  return taskStatus(status) === 'DONE' || taskStatus(status) === 'COMPLETED';
}

export function taskAssignees(task: TaskRecord): string[] {
  return [
    ...new Set(
      [
        task.assigneeId,
        ...(Array.isArray(task.assigneeIds) ? task.assigneeIds : []),
      ]
        .filter(Boolean)
        .map(idToString),
    ),
  ];
}

export function taskDependencies(task: TaskRecord): string[] {
  return [
    ...new Set(
      (Array.isArray(task.dependsOnTaskIds) ? task.dependsOnTaskIds : []).map(
        idToString,
      ),
    ),
  ];
}

export function taskVersion(task: TaskRecord): number {
  return task.version ?? 1;
}
