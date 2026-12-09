import { useEffect, useMemo, useState } from 'react';
import { getMyTasksApi, getProjectMyTasksApi } from 'api/board.api';
import { TASK_LIST_PAGE_SIZE } from 'src/features/kanban/taskList';
import { getErrorStatus, unwrapData } from 'src/features/shared/types/api';

export { useVietnamDay } from 'src/features/shared/hooks/useVietnamDay';

async function readPage(projectId, query, page, limit, signal) {
  const params = new URLSearchParams(query);
  params.set('page', String(page));
  params.set('limit', String(limit));
  const response = await (projectId
    ? getProjectMyTasksApi(projectId, params, { signal }) : getMyTasksApi(params, { signal }));
  const payload = unwrapData(response.data);
  const { items, meta, stats } = payload ?? {};
  if (!Array.isArray(items) || meta?.page !== page || meta?.limit !== limit ||
    !Number.isInteger(meta.total) || meta.total < 0 || meta.totalPages !== Math.ceil(meta.total / limit) ||
    !Number.isFinite(stats?.totalTasks) || !Number.isFinite(stats?.overdueTasks) ||
    !Number.isFinite(stats?.completionRate) || !stats.tasksByStatus) {
    throw new Error('Gateway trả dữ liệu Việc của tôi không hợp lệ.');
  }
  return payload;
}

async function readUndated(projectId, query, signal, onProgress) {
  const first = await readPage(projectId, query, 1, 100, signal);
  const undated = new Map();
  let result = first;
  for (let page = 1; page <= Math.max(1, first.meta.totalPages); page += 1) {
    if (signal.aborted) return;
    if (page > 1) result = await readPage(projectId, query, page, 100, signal);
    if (signal.aborted) return;
    if (result.meta.total !== first.meta.total) {
      throw new Error('Danh sách vừa thay đổi trong lúc lọc. Vui lòng thử lại.');
    }
    for (const task of result.items) {
      if (task.dueDate === null) undated.set(JSON.stringify([task.projectId, task.id]), task);
    }
    onProgress({ page, totalPages: first.meta.totalPages });
  }
  return { items: [...undated.values()], stats: first.stats };
}

export function useMyTasks({ userId, scopeProjectId, filterProjectId, page, query, undated, revision }) {
  const projectId = scopeProjectId || filterProjectId;
  const separateStats = Boolean(filterProjectId && !scopeProjectId);
  const requestedPage = undated ? 1 : page;
  const [result, setResult] = useState(null);
  const [progress, setProgress] = useState(null);
  const [statsResult, setStatsResult] = useState(null);
  const [statsRetry, setStatsRetry] = useState(0);
  const statsKey = JSON.stringify([userId, scopeProjectId, revision]);
  const request = useMemo(() => ({ statsKey, projectId, query, requestedPage, undated }),
    [statsKey, projectId, query, requestedPage, undated]);
  const currentStats = statsResult?.key === statsKey ? statsResult.stats : null;

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const { signal } = controller;
    const pending = undated
      ? readUndated(projectId, query, signal, (value) => setProgress({ request, value }))
      : readPage(projectId, query, requestedPage, TASK_LIST_PAGE_SIZE, signal);
    pending.then((data) => {
      if (signal.aborted) return;
      setResult({ request, data });
      if (!separateStats) setStatsResult({ key: statsKey, stats: data.stats });
    }).catch((error) => {
      if (signal.aborted) return;
      setResult({ request, error });
      if (!separateStats && [401, 403, 404].includes(getErrorStatus(error))) {
        setStatsResult((previous) => previous?.key === statsKey ? null : previous);
      }
    });
    return () => controller.abort();
  }, [userId, projectId, query, requestedPage, undated, request, separateStats, statsKey]);

  const statsRequest = useMemo(() => ({ statsKey, statsRetry }), [statsKey, statsRetry]);
  useEffect(() => {
    if (!userId || !separateStats || currentStats) return;
    const controller = new AbortController();
    readPage('', '', 1, 1, controller.signal).then(({ stats }) => {
      if (!controller.signal.aborted) setStatsResult({ key: statsKey, stats });
    }).catch((error) => {
      if (!controller.signal.aborted) setStatsResult({ request: statsRequest, error });
    });
    return () => controller.abort();
  }, [userId, separateStats, currentStats, statsKey, statsRequest]);

  const current = userId && result?.request === request ? result : null;
  const data = current?.data;
  const limit = TASK_LIST_PAGE_SIZE;
  const offset = (page - 1) * limit;
  const list = data && (undated ? {
    items: data.items.slice(offset, offset + limit),
    meta: { page, limit, total: data.items.length, totalPages: Math.ceil(data.items.length / limit) },
  } : data);
  const denied = [401, 403, 404].includes(getErrorStatus(current?.error));
  const stats = userId && (separateStats || !denied) ? currentStats : null;
  return {
    list, error: current?.error, loading: Boolean(userId) && !current,
    progress: progress?.request === request ? progress.value : null,
    stats, statsError: separateStats ? (statsResult?.request === statsRequest ? statsResult.error : null) : current?.error,
    retryStats: () => setStatsRetry((value) => value + 1),
  };
}
