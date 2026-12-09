import { TASK_LIST_PAGE_SIZE } from 'src/features/kanban/taskList';
import { assigneeIds, normalizePriority } from 'src/features/work-task/taskFields';

const DAY = 86_400_000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const weekdays = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export const FIRST_TIMELINE_PAGES = { scheduled: 1, unscheduled: 1 };
export const EMPTY_TIMELINE_FILTERS = { q: '', states: [], assignees: [], labels: [], priorities: [] };

export function timelinePath(projectId) {
  return projectId ? `/projects/${encodeURIComponent(projectId)}/timeline` : '/projects/timeline';
}

export function isTimelinePath(pathname) {
  return /^\/projects\/(?:[^/]+\/)?timeline\/?$/.test(pathname);
}

function dayNumber(value) {
  return Date.parse(`${value}T00:00:00.000Z`) / DAY;
}

function isoDay(number) {
  return new Date(number * DAY).toISOString().slice(0, 10);
}

export function isCalendarDay(value) {
  if (typeof value !== 'string' || !DATE_ONLY.test(value)) return false;
  const number = dayNumber(value);
  return Number.isFinite(number) && isoDay(number) === value;
}

export function getTimelinePeriod(view, anchor) {
  const date = new Date(dayNumber(anchor) * DAY);
  if (view === 'week') {
    const monday = dayNumber(anchor) - (date.getUTCDay() + 6) % 7;
    return { from: isoDay(monday), to: isoDay(monday + 6) };
  }

  date.setUTCDate(1);
  const from = date.toISOString().slice(0, 10);
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return { from, to: date.toISOString().slice(0, 10) };
}

export function moveTimelinePeriod(view, range, direction) {
  const first = dayNumber(range.from);
  if (view === 'week') return isoDay(first + direction * 7);
  const date = new Date(first * DAY);
  date.setUTCMonth(date.getUTCMonth() + direction, 1);
  return date.toISOString().slice(0, 10);
}

export function getTimelineDays({ from, to }) {
  const first = dayNumber(from);
  return Array.from({ length: dayNumber(to) - first + 1 }, (_, index) => {
    const date = new Date((first + index) * DAY);
    return { date: isoDay(first + index), weekday: weekdays[date.getUTCDay()], day: date.getUTCDate(), weekend: date.getUTCDay() % 6 === 0 };
  });
}

export function getTimelineBar(task, range) {
  if (!isCalendarDay(task.startDate) || !isCalendarDay(task.dueDate) || task.startDate > task.dueDate ||
    task.startDate > range.to || task.dueDate < range.from) return null;
  const before = task.startDate < range.from;
  const after = task.dueDate > range.to;
  const first = dayNumber(range.from);
  const start = before ? 0 : dayNumber(task.startDate) - first;
  const end = dayNumber(after ? range.to : task.dueDate) - first + 1;
  return { start, end, before, after };
}

export function getVisibleDependencies(rows) {
  const bars = new Map(rows.flatMap(({ task, bar }, index) => bar ? [[task.id, { ...bar, row: index }]] : []));
  return rows.flatMap(({ task }) => {
    const target = bars.get(task.id);
    if (!target) return [];
    return (task.dependsOnTaskIds ?? []).flatMap((id) => {
      const source = bars.get(id);
      return source && id !== task.id ? [{ id: JSON.stringify([id, task.id]), source, target }] : [];
    });
  });
}

export function displayTimelineDate(day) {
  return day ? `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}` : '—';
}

export function timelineFilterCount(filters) {
  return Number(Boolean(filters.q.trim())) + filters.states.length + filters.assignees.length + filters.labels.length + filters.priorities.length;
}

export function filterTimelinePage(items, filters, page, limit = TASK_LIST_PAGE_SIZE) {
  const query = filters.q.trim().toLocaleLowerCase('vi');
  const matches = items.filter((task) => {
    return (!query || [task.code, task.title].some((value) => value?.toLocaleLowerCase('vi').includes(query))) &&
      (!filters.states.length || filters.states.includes(task.status)) &&
      (!filters.priorities.length || filters.priorities.includes(normalizePriority(task.priority).toLowerCase())) &&
      (!filters.assignees.length || assigneeIds(task).some((id) => filters.assignees.includes(id))) &&
      (!filters.labels.length || task.labelIds?.some((id) => filters.labels.includes(id)));
  });
  const total = matches.length;
  return { items: matches.slice((page - 1) * limit, page * limit), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
