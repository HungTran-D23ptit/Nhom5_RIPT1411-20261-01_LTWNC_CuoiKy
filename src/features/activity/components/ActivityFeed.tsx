import { useCallback } from 'react';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import { usePaginatedQuery } from 'src/features/shared/hooks/usePaginatedQuery';
import { useProjectRole } from 'src/features/shared/hooks/useProjectRole';
import { listActivities } from '../api';
import type { Activity, ActivityListParams, ActivityQuery } from '../types';
import { ActivityList } from './ActivityList';

export interface ActivityFeedProps {
  projectId: string;
  compact?: boolean;
  limit?: number;
  query?: ActivityQuery;
  className?: string;
}

export function ActivityFeed({
  projectId,
  compact = false,
  limit = 10,
  query = {},
  className,
}: ActivityFeedProps) {
  const { role, isLoading: roleLoading, hasPermission } = useProjectRole(projectId);
  const canReadActivity = Boolean(role && hasPermission(PROJECT_PERMISSION.ACTIVITY_READ));
  const fetcher = useCallback(
    (params: ActivityListParams, signal: AbortSignal) => listActivities(projectId, params, signal),
    [projectId],
  );
  const list = usePaginatedQuery<Activity, ActivityQuery>(fetcher, {
    params: query,
    limit,
    enabled: Boolean(projectId) && canReadActivity,
  });

  if (!projectId) {
    return (
      <div className={className}>
        <p className="text-xs text-slate-500">Chọn một dự án để xem nhật ký hoạt động.</p>
      </div>
    );
  }

  if (!roleLoading && !canReadActivity) {
    return null;
  }

  if (list.error) {
    return (
      <div className={className}>
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          {list.error}
          <button type="button" onClick={list.refetch} className="rounded-md border border-rose-300 px-2 py-0.5 font-medium">
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  if (list.isLoading && list.items.length === 0) {
    return (
      <div className={className} aria-busy="true" aria-label="Đang tải nhật ký">
        <div className="space-y-2">
          {Array.from({ length: compact ? 3 : 4 }, (_, i) => (
            <div key={i} className="h-8 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  if (list.isEmpty) {
    return (
      <div className={className}>
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
          Chưa có hoạt động nào.
        </p>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className={list.isLoading ? 'opacity-60' : undefined}>
        <ActivityList items={list.items} compact={compact} />
      </div>
    </div>
  );
}
