import { useCallback } from 'react';
import { getProjectDashboardApi } from 'api/analytics.api';
import type { Dashboard } from '../types';
import { useOverviewRequest } from './useOverviewRequest';

export function useProjectDashboard(projectId: string, refreshKey = 0) {
  const load = useCallback(async (signal: AbortSignal): Promise<Dashboard> => {
    const { data } = await getProjectDashboardApi(projectId, { signal });
    // Analytics uses a { statusCode, message, data } envelope on the Docker stack.
    const dashboard = data?.data ?? data;
    if (typeof dashboard?.totalTasks !== 'number' || !dashboard.tasksByStatus ||
      !dashboard.overdueTasks || !dashboard.completedLateTasks || typeof dashboard.completionRate !== 'number') {
      throw new Error('Invalid dashboard response');
    }
    return dashboard;
  }, [projectId]);

  return useOverviewRequest(projectId ? load : null, refreshKey);
}
