import { useEffect, useState } from 'react';
import { getProjectAlertsApi } from 'api/board.api';
import { unwrapData } from 'src/features/shared/types/api';

const noBadges = new Map();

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

export function useWorkTaskBadges(projectId, boardRevision) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!projectId) return;
    const controller = new AbortController();
    loadBlockedTasks(projectId, controller.signal)
      .then((blockedTasks) => {
        if (controller.signal.aborted) return;
        const badges = new Map();
        for (const task of blockedTasks) {
          badges.set(task.taskId, { blocked: true, blockingTaskIds: task.blockedByTaskIds ?? [] });
        }
        setResult({ projectId, badges });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setResult({ projectId, badges: new Map() });
      });
    return () => controller.abort();
  }, [projectId, boardRevision]);

  return result?.projectId === projectId ? result.badges : noBadges;
}
