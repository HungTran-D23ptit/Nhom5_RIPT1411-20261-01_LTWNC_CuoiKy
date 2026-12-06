import type { StatusGroup } from 'src/features/kanban/types';
import type { Paginated } from 'src/features/shared/types/api';

export interface Dashboard {
  projectId: string;
  totalTasks: number;
  tasksByStatus: { todo: number; inProgress: number; review: number; done: number };
  overdueTasks: { count: number };
  completedLateTasks: { count: number };
  completionRate: number;
}

export type AlertType = 'OVERDUE' | 'DUE_SOON' | 'BLOCKED' | 'REQUIREMENT_WITHOUT_TASK';

interface TaskAlertFields {
  taskId: string;
  title: string | null;
  code: string | null;
  status: StatusGroup;
  dueDate: string | null;
  assigneeIds: string[];
}

export type ProjectAlert =
  | (TaskAlertFields & { type: 'OVERDUE' | 'DUE_SOON' })
  | (TaskAlertFields & { type: 'BLOCKED'; blockedByTaskIds: string[]; unresolvedDependencyCount: number })
  | { type: 'REQUIREMENT_WITHOUT_TASK'; requirementId: string; title: string | null };

export interface AlertsPage extends Paginated<ProjectAlert> {
  counts: Partial<Record<AlertType, number>>;
  dueSoonThrough: string;
  generatedAt: string;
  meta: Paginated<ProjectAlert>['meta'] & { hasNextPage?: boolean };
}

export interface ProjectInfo {
  _id: string;
  name: string;
  identifier?: string;
  description?: string;
  status?: string;
}

export interface ProjectMember {
  id: string;
  name: string;
  avatar?: string;
}
