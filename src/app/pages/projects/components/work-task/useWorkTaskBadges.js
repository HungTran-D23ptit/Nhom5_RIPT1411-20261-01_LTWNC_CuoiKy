import { useEffect, useState } from 'react';
import { getProjectAlertsApi } from 'api/board.api';
import { getProjectTimeSummary } from 'api/work';
import { errorStatus } from 'src/features/kanban/errors';
import { unwrapData } from 'src/features/shared/types/api';

const noBadges = new Map();
let hasTimeSummaryRoute = true;

async function loadBlockedTasks(projectId, signal) {
  const blocked = [];
  let page = 1;
  let hasNextPage;
  do {
    const { data } = await getProjectAlertsApi(projectId, { type: 'BLOCKED', page, limit: 100 }, { signal });
    const alerts = unwrapData(data);
    blocked.push(...alerts.items);
    hasNextPage = alerts.meta.hasNextPage ?? page < alerts.meta.totalPages;
    page++;
  } while (hasNextPage && !signal.aborted);
  return blocked;
}

async function loadTimeSummary(projectId, signal) {
  if (!hasTimeSummaryRoute) return [];
  try {
    const { data } = await getProjectTimeSummary(projectId, { signal });
    return unwrapData(data)?.tasks ?? [];
  } catch (error) {
    // A missing route applies to every project on this Gateway. Retry other errors on refresh.
    if (errorStatus(error) === 404 && typeof error.message === 'string' && error.message.startsWith('Cannot GET ')) {
      hasTimeSummaryRoute = false;
    }
    return [];
  }
}

export function useWorkTaskBadges(projectId, boardRevision) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!projectId) return;
    const controller = new AbortController();
    Promise.allSettled([loadBlockedTasks(projectId, controller.signal), loadTimeSummary(projectId, controller.signal)])
      .then(([blocked, summary]) => {
        if (controller.signal.aborted) return;
        const badges = new Map();
        const blockedTasks = blocked.status === 'fulfilled' ? blocked.value : [];
        for (const task of blockedTasks) {
          badges.set(task.taskId, { blocked: true, blockingTaskIds: task.blockedByTaskIds ?? [] });
        }
        const timedTasks = summary.status === 'fulfilled' ? summary.value : [];
        for (const task of timedTasks) {
          const runningUserIds = (task.byUser ?? []).filter((user) => user.running).map((user) => user.userId);
          if (runningUserIds.length) badges.set(task.taskId, { ...badges.get(task.taskId), runningUserIds });
        }
        setResult({ projectId, badges });
      });
    return () => controller.abort();
  }, [projectId, boardRevision]);

  return result?.projectId === projectId ? result.badges : noBadges;
}
