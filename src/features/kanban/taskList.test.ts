import { describe, expect, it } from 'vitest';
import { EMPTY_TASK_FILTERS, filterListByPriority, taskFilterParams } from './taskList';

describe('Work task list queries', () => {
  it('encodes literal search text and repeats each selected query key', () => {
    const params = taskFilterParams({
      ...EMPTY_TASK_FILTERS, q: '  UI [a]&b  ', assignees: ['u2', 'u1', 'u2'],
      labels: ['qa', 'design'], states: ['TODO', 'REVIEW'], dueFrom: '2026-12-07',
    });
    expect(params.get('q')).toBe('UI [a]&b');
    expect(params.getAll('assigneeId')).toEqual(['u1', 'u2']);
    expect(params.getAll('labelId')).toEqual(['design', 'qa']);
    expect(params.getAll('status')).toEqual(['REVIEW', 'TODO']);
    expect(params.get('dueFrom')).toBe('2026-12-07');
    expect(params.has('dueTo')).toBe(false);
    expect(params.toString()).not.toContain('%5B%5D=');
    expect(taskFilterParams(EMPTY_TASK_FILTERS).toString()).toBe('');
  });

  it('keeps server order and page-relative groups when the existing priority filter is used', () => {
    const pages = [
      { items: [{ id: 'a', priority: 'high' }, { id: 'b', priority: 'low' }], groups: [{ key: 'TODO', hasDueDate: true, offset: 0, count: 2 }] },
      { items: [{ id: 'c', priority: 'high' }, { id: 'd', priority: 'high' }], groups: [
        { key: 'TODO', hasDueDate: true, offset: 0, count: 1 },
        { key: 'TODO', hasDueDate: false, offset: 1, count: 1 },
      ] },
    ];
    const list = filterListByPriority(pages, ['high'], 1, 10);
    expect(list.items.map(({ id }) => id)).toEqual(['a', 'c', 'd']);
    expect(list.groups).toEqual([
      { key: 'TODO', hasDueDate: true, offset: 0, count: 2 },
      { key: 'TODO', hasDueDate: false, offset: 2, count: 1 },
    ]);
    const last = filterListByPriority(pages, ['high'], 2, 2);
    expect(last.meta).toEqual({ total: 3, totalPages: 2, page: 2, limit: 2 });
    expect(last.groups).toEqual([{ key: 'TODO', hasDueDate: false, offset: 0, count: 1 }]);
  });
});
