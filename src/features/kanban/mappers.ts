import { STATUS_GROUPS, taskCalendarDay } from './constants';
import type { BoardColumn, KanbanCard, KanbanColumn } from './types';

type Label = { id: string; name: string; color: string; unresolved?: boolean };

export function toColumn(column: KanbanColumn): BoardColumn {
  return {
    id: column.id,
    title: column.name,
    statusGroup: column.statusGroup,
    color: STATUS_GROUPS[column.statusGroup].color,
  };
}

export function toIssue(card: KanbanCard, fallbackColumn?: BoardColumn) {
  const priority = card.priority?.toLowerCase() || 'medium';
  const assigneeIds = [...new Set([...(card.assigneeIds ?? []), card.assigneeId].filter((id): id is string => Boolean(id)))];
  return {
    id: card.id,
    projectId: card.projectId,
    key: card.code || card.id.slice(-6).toUpperCase(),
    title: card.title ?? '',
    description: card.description ?? '',
    columnId: card.columnId || fallbackColumn?.id || null,
    status: card.status || fallbackColumn?.statusGroup || null,
    priority: ['none', 'low', 'medium', 'high', 'urgent'].includes(priority) ? priority : 'medium',
    assigneeId: card.assigneeId || assigneeIds[0] || '',
    assigneeIds,
    labelIds: card.labelIds ?? [],
    startDate: card.startDate ? taskCalendarDay(card.startDate) : '',
    dueDate: card.dueDate ? taskCalendarDay(card.dueDate) : '',
    version: Number(card.version) || 1,
    position: card.position,
    subtasks: card.subtasks ?? [],
    comments: card.comments ?? [],
    createdAt: card.createdAt ?? '',
  };
}

export function withIssueLabels<T extends { labelIds?: string[] }>(issue: T, labelsById: Map<string, Label>) {
  if (!issue.labelIds) return issue;
  const labelItems: Label[] = issue.labelIds.map((id) => labelsById.get(id) ?? { id, name: id, color: '#64748b', unresolved: true });
  return { ...issue, labelItems, labels: labelItems.map(({ name }) => name) };
}
