import { useEffect, useState } from 'react';
import { getProjectTimeSummary, listBlockedTasks } from 'api/work';
import { unwrapData } from 'src/features/shared/types/api';

const noBadges = new Map();

export function useWorkTaskBadges(projectId, boardRevision) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!projectId) return;
    const controller = new AbortController();
    const config = { signal: controller.signal };
    Promise.allSettled([listBlockedTasks(projectId, config), getProjectTimeSummary(projectId, config)])
      .then(([blocked, summary]) => {
        if (controller.signal.aborted) return;
        const badges = new Map();
        const blockedData = blocked.status === 'fulfilled' ? unwrapData(blocked.value.data) : null;
        const blockedTasks = Array.isArray(blockedData) ? blockedData : [];
        for (const task of blockedTasks) {
          badges.set(task.taskId, { blocked: true, blockingTaskIds: task.blockingTaskIds ?? [] });
        }
        const timedTasks = summary.status === 'fulfilled' ? unwrapData(summary.value.data)?.tasks ?? [] : [];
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
