import { useEffect, useMemo, useState } from 'react';
import { getProjectTaskTimelineApi } from 'api/board.api';
import { TASK_LIST_PAGE_SIZE } from 'src/features/kanban/taskList';
import { getErrorStatus, unwrapData } from 'src/features/shared/types/api';
import { filterTimelinePage, isCalendarDay, timelineFilterCount } from './timeline';

function isTimelinePage(group, page, limit) {
  const { items, meta } = group ?? {};
  return Array.isArray(items) && items.every((task) => typeof task?.id === 'string') && meta?.page === page && meta.limit === limit &&
    Number.isInteger(meta.total) && meta.total >= 0 && meta.totalPages === Math.ceil(meta.total / limit);
}

async function readTimeline({ projectId, view, anchor }, page, unscheduledPage, limit, signal) {
  const response = await getProjectTaskTimelineApi(projectId,
    { view, anchor, page, limit, unscheduledPage, unscheduledLimit: limit }, { signal });
  const payload = unwrapData(response.data);
  const { range, scheduled, unscheduled } = payload ?? {};
  if (!isCalendarDay(range?.from) || !isCalendarDay(range.to) || range.from > range.to ||
    Date.parse(range.to) - Date.parse(range.from) > 30 * 86_400_000 ||
    !isTimelinePage(scheduled, page, limit) || !isTimelinePage(unscheduled, unscheduledPage, limit)) {
    throw new Error('Gateway trả dữ liệu Timeline không hợp lệ.');
  }
  return payload;
}

async function readFullTimeline(scope, signal) {
  const limit = 100;
  const first = await readTimeline(scope, 1, 1, limit, signal);
  const scheduled = new Map(first.scheduled.items.map((task) => [task.id, task]));
  const unscheduled = new Map(first.unscheduled.items.map((task) => [task.id, task]));
  const scheduledPages = Math.max(1, first.scheduled.meta.totalPages);
  const unscheduledPages = Math.max(1, first.unscheduled.meta.totalPages);
  const changed = () => new Error('Công việc vừa thay đổi trong lúc tải bộ lọc. Vui lòng thử lại.');

  for (let page = 2; page <= Math.max(scheduledPages, unscheduledPages); page += 1) {
    signal.throwIfAborted();
    const next = await readTimeline(scope, Math.min(page, scheduledPages), Math.min(page, unscheduledPages), limit, signal);
    if (next.scheduled.meta.total !== first.scheduled.meta.total || next.unscheduled.meta.total !== first.unscheduled.meta.total) throw changed();
    if (page <= scheduledPages) next.scheduled.items.forEach((task) => scheduled.set(task.id, task));
    if (page <= unscheduledPages) next.unscheduled.items.forEach((task) => unscheduled.set(task.id, task));
  }

  if (scheduled.size !== first.scheduled.meta.total || unscheduled.size !== first.unscheduled.meta.total) throw changed();
  return { range: first.range, scheduled: [...scheduled.values()], unscheduled: [...unscheduled.values()] };
}

export function useTaskTimeline({ projectId, userId, view, anchor, revision, filters, pages }) {
  const [result, setResult] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const filterCount = timelineFilterCount(filters);
  const filtered = filterCount > 0;
  const scope = useMemo(() => ({ projectId, view, anchor, userId, revision, retryCount }),
    [projectId, view, anchor, userId, revision, retryCount]);
  const page = filtered ? 1 : pages.scheduled;
  const unscheduledPage = filtered ? 1 : pages.unscheduled;
  const request = useMemo(() => ({ scope, page, unscheduledPage, filtered }), [scope, page, unscheduledPage, filtered]);
  const cached = filtered && snapshot?.scope === scope ? snapshot.data : null;

  useEffect(() => {
    if (!scope.projectId || !scope.userId || cached) return;
    const controller = new AbortController();
    const { signal } = controller;
    const pending = filtered ? readFullTimeline(scope, signal) : readTimeline(scope, page, unscheduledPage, TASK_LIST_PAGE_SIZE, signal);
    pending.then((data) => {
      if (signal.aborted) return;
      if (filtered) setSnapshot({ scope, data });
      else setResult({ request, data });
    }).catch((error) => {
      if (signal.aborted) return;
      if ([401, 403, 404].includes(getErrorStatus(error))) setSnapshot(null);
      setResult({ request, error });
    });
    return () => controller.abort();
  }, [scope, request, page, unscheduledPage, filtered, cached]);

  const current = result?.request === request ? result : null;
  const data = useMemo(() => {
    if (!filtered) return current?.data;
    if (!cached) return undefined;
    return {
      range: cached.range,
      scheduled: filterTimelinePage(cached.scheduled, filters, pages.scheduled),
      unscheduled: filterTimelinePage(cached.unscheduled, filters, pages.unscheduled),
    };
  }, [filtered, current, cached, filters, pages.scheduled, pages.unscheduled]);
  const taskLookup = useMemo(() => {
    const items = cached ? [...cached.scheduled, ...cached.unscheduled] : [...(data?.scheduled.items ?? []), ...(data?.unscheduled.items ?? [])];
    return new Map(items.map((task) => [task.id, task]));
  }, [cached, data]);

  return {
    data, taskLookup, filterCount, error: current?.error,
    loading: Boolean(projectId && userId) && !data && !current?.error,
    retry: () => setRetryCount((count) => count + 1),
  };
}
