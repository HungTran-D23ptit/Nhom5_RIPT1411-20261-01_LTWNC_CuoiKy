import { STATUS_GROUPS } from 'src/features/kanban/constants';
import { taskFilterParams } from 'src/features/kanban/taskList';

export const MY_TASKS_PATH = '/projects/my-issues';
export const myTasksPath = (projectId) => projectId
  ? `/projects/${encodeURIComponent(projectId)}/my-issues` : MY_TASKS_PATH;

export const DUE_FILTERS = {
  all: 'Tất cả hạn', overdue: 'Quá hạn', today: 'Hôm nay', week: '7 ngày tới', undated: 'Chưa có hạn',
};

export function readMyTasksFilters(params) {
  const due = params.get('due');
  const page = Number(params.get('page'));
  return {
    q: (params.get('q') ?? '').slice(0, 200),
    states: [...new Set(params.getAll('status').filter((status) => Object.hasOwn(STATUS_GROUPS, status)))],
    labels: [...new Set(params.getAll('labelId').map((id) => id.trim()).filter((id) => id.length && id.length <= 128))].slice(0, 100),
    due: Object.hasOwn(DUE_FILTERS, due) ? due : 'all',
    sortDir: params.get('sortDir') === 'desc' ? 'desc' : 'asc',
    page: Number.isInteger(page) && page >= 1 && page <= 10_000_000 ? page : 1,
  };
}

export function myTasksApiQuery(filters, today) {
  const { due, sortDir } = filters;
  let dueTo = '';
  if (due === 'today') dueTo = today;
  if (due === 'week') {
    const lastDay = new Date(`${today}T00:00:00Z`);
    lastDay.setUTCDate(lastDay.getUTCDate() + 6);
    dueTo = lastDay.toISOString().slice(0, 10);
  }
  const params = taskFilterParams({ ...filters, assignees: [], dueFrom: dueTo ? today : '', dueTo });
  if (due === 'overdue') params.set('overdue', 'true');
  params.set('sortDir', sortDir);
  return params.toString();
}

export function myTasksScopeParams(search, labelIds = []) {
  const params = new URLSearchParams(search);
  for (const key of ['project', 'page', 'labelId', 'task', 'title']) params.delete(key);
  for (const id of labelIds) params.append('labelId', id);
  return params;
}
