export type StatusGroup = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';

export interface KanbanColumn {
  id: string;
  name: string;
  statusGroup: StatusGroup;
  taskCount?: number;
}

export interface KanbanCard {
  id: string;
  projectId?: string;
  code?: string | null;
  title?: string | null;
  description?: string | null;
  status?: string | null;
  columnId?: string | null;
  priority?: string | null;
  assigneeId?: string | null;
  assigneeIds?: string[] | null;
  labelIds?: string[] | null;
  startDate?: string | null;
  dueDate?: string | null;
  position?: number | string | null;
  version: number;
  createdAt?: string;
  subtasks?: unknown[];
  comments?: unknown[];
}

export interface BoardColumn {
  id: string;
  title: string;
  statusGroup: StatusGroup;
  color: string;
}
