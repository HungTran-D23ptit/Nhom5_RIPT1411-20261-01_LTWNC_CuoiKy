export const EMPTY_TASK_FILTERS = {
  q: '', assignees: [], labels: [], states: [], priorities: [], dueFrom: '', dueTo: '',
};

export const TASK_LIST_FIELDS = [
  ['dueDate', 'Hạn chót'],
  ['priority', 'Độ ưu tiên'],
  ['status', 'Trạng thái'],
  ['assignee', 'Người phụ trách'],
];

export const TASK_LIST_PAGE_SIZE = 20;

export function taskFilterParams({ q, assignees, labels, states, dueFrom, dueTo }) {
  const params = new URLSearchParams();
  for (const [key, value] of [['q', q.trim()], ['dueFrom', dueFrom], ['dueTo', dueTo]]) {
    if (value) params.set(key, value);
  }
  for (const [key, values] of [['assigneeId', assignees], ['labelId', labels], ['status', states]]) {
    for (const value of [...new Set(values)].sort()) params.append(key, value);
  }
  return params;
}

export function getListSections(items, groups) {
  if (!groups.length) return [{ items }];
  return groups.map((group) => ({ ...group, items: items.slice(group.offset, group.offset + group.count) }));
}

export function filterListByPriority(pages, priorities, page, limit) {
  const matches = new Map();
  for (const { items, groups = [] } of pages) {
    for (const { items: sectionItems, ...group } of getListSections(items, groups)) {
      for (const item of sectionItems) {
        if (priorities.includes(item.priority) && !matches.has(item.id)) matches.set(item.id, { item, group });
      }
    }
  }

  const total = matches.size;
  const selected = [...matches.values()].slice((page - 1) * limit, page * limit);
  const groups = [];
  const items = selected.map(({ item, group }, offset) => {
    if (group.hasDueDate === undefined) return item;
    const last = groups.at(-1);
    if (last?.key === group.key && last.hasDueDate === group.hasDueDate) last.count++;
    else groups.push({ key: group.key, hasDueDate: group.hasDueDate, offset, count: 1 });
    return item;
  });
  return { items, groups, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
