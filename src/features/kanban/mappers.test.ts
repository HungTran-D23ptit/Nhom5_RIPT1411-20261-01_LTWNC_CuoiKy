import { describe, expect, it } from 'vitest';
import { daysUntilDue } from './constants';
import { toColumn, toIssue, withIssueLabels } from './mappers';

describe('Kanban card mapping', () => {
  it('preserves NONE, all assignees and labels, including unknown legacy IDs', () => {
    const issue = toIssue({
      id: '123abcdef', code: null, title: null, columnId: null,
      priority: 'NONE', assigneeId: 'first', assigneeIds: ['first', 'second'],
      labelIds: ['known', 'old'], startDate: '2026-12-01T00:00:00Z', dueDate: null,
      version: 4, position: 2048,
    });
    expect(withIssueLabels(issue, new Map([['known', { id: 'known', name: 'Giao diện', color: '#ff0000' }]]))).toMatchObject({
      key: 'ABCDEF', title: '', priority: 'none', columnId: null,
      assigneeId: 'first', assigneeIds: ['first', 'second'],
      labels: ['Giao diện', 'old'],
      labelItems: [{ id: 'known', name: 'Giao diện', color: '#ff0000' }, { id: 'old', name: 'old' }],
      startDate: '2026-12-01', dueDate: '', version: 4, position: 2048,
    });
  });

  it('uses the containing column for a legacy card and retains the renamed status group', () => {
    const column = toColumn({ id: 'uuid', name: 'Đợi phản hồi', statusGroup: 'REVIEW' });
    expect(toIssue({ id: 'old', version: 1, assigneeId: 'legacy' }, column)).toMatchObject({
      columnId: 'uuid', status: 'REVIEW', assigneeIds: ['legacy'],
    });
  });

  it('switches the due date at midnight in Vietnam', () => {
    expect(daysUntilDue('2026-12-06', new Date('2026-12-06T16:59:59Z'))).toBe(0);
    expect(daysUntilDue('2026-12-06', new Date('2026-12-06T17:00:00Z'))).toBe(-1);
  });

  it('shows a stored timestamp on its Vietnamese calendar day', () => {
    expect(toIssue({ id: 'task', version: 1, startDate: '2026-12-06T17:00:00Z', dueDate: '2026-12-09T17:30:00Z' })).toMatchObject({
      startDate: '2026-12-07', dueDate: '2026-12-10',
    });
  });
});
