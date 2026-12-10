import { useCallback, useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import { ArrowPathIcon, ArrowRightIcon } from '@heroicons/react/24/outline';
import PlaneAvatar from 'app/pages/projects/components/PlaneAvatar';
import { listActivities } from 'src/features/activity/api';
import {
  actionLabel,
  actorDisplay,
  formatDateTime,
  formatRelativeTime,
  humanizeActivitySummary,
} from 'src/features/activity/utils';
import { errorStatus } from 'src/features/kanban/errors';
import { overviewErrorMessage } from '../errors';
import { useOverviewRequest } from '../hooks/useOverviewRequest';
import type { ProjectMember } from '../types';
import { activityLink } from '../utils';
import { LoadingRows, SectionState } from './SectionState';

export function RecentActivityCard({
  projectId,
  members = [],
  isMember,
  isCheckingAccess,
  accessError,
  refreshKey,
  reloadAccess,
}: {
  projectId: string;
  members?: ProjectMember[];
  isMember: boolean;
  isCheckingAccess: boolean;
  accessError: unknown;
  refreshKey: number;
  reloadAccess: () => void;
}) {
  const load = useCallback(async (signal: AbortSignal) => {
    const page = await listActivities(projectId, { page: 1, limit: 10 }, signal);
    if (!Array.isArray(page?.items)) throw new Error('Invalid activity response');
    return page.items;
  }, [projectId]);
  const { data, isLoading, error, reload } = useOverviewRequest(isMember ? load : null, refreshKey);
  const forbidden = errorStatus(error) === 403;

  const memberMap = useMemo(
    () => new Map(members.map((member) => [member.id, member])),
    [members],
  );

  useEffect(() => {
    if (forbidden) reloadAccess();
  }, [forbidden, reloadAccess]);

  const denied = forbidden || (!isMember && !isCheckingAccess && !accessError);
  const loadError = error || accessError;
  const busy = isLoading || (isCheckingAccess && !isMember);

  return (
    <section aria-labelledby="recent-activity-heading" aria-busy={busy} className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="recent-activity-heading" className="text-base font-semibold">Hoạt động gần đây</h2>
        {isMember && !denied && (
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Làm mới hoạt động" title="Làm mới hoạt động" disabled={busy} onClick={reload}
              className="cursor-pointer rounded-md p-1 text-slate-600 hover:bg-slate-100 disabled:cursor-default dark:text-slate-300 dark:hover:bg-slate-800">
              <ArrowPathIcon aria-hidden="true" className={`size-4 ${busy ? 'animate-spin' : ''}`} />
            </button>
            <Link to={`/projects/${encodeURIComponent(projectId)}/activity`} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-300">
              Xem tất cả <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}
      </header>
      {denied || loadError ? (
        <SectionState status="error" message={overviewErrorMessage(denied ? { status: 403 } : loadError, 'activity')}
          onRetry={denied || errorStatus(loadError) === 403 ? undefined : isMember ? reload : reloadAccess} />
      ) : busy && !data ? (
        <LoadingRows label="Đang tải hoạt động" count={5} />
      ) : data?.length === 0 ? (
        <SectionState status="empty" title="Chưa có hoạt động nào" message="Hoạt động sẽ xuất hiện khi có thay đổi trong dự án." />
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800" aria-label="Hoạt động mới nhất">
          {data?.map((item) => {
            const href = activityLink(projectId, item);
            const code = item.metadata?.code;
            const member = memberMap.get(item.actorId);
            const resolvedActor = item.actorName?.trim()
              ? actorDisplay(item)
              : (member?.name?.trim() || 'Một thành viên');
            const actionText = actionLabel(item.action);
            const summaryText = humanizeActivitySummary(item.summary);
            const showSummary = Boolean(
              summaryText &&
                summaryText.toLowerCase() !== actionText.toLowerCase(),
            );
            const label = (
              <>
                {actionText}
                {typeof code === 'string' && code && (
                  <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {code}
                  </span>
                )}
              </>
            );
            return (
              <li key={item.id} className="flex items-start gap-2.5 py-2.5 text-sm">
                <div className="mt-0.5 shrink-0">
                  <PlaneAvatar user={{ id: item.actorId, name: resolvedActor, avatar: member?.avatar }} size="size-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="min-w-0 wrap-break-word text-[13px] leading-snug text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{resolvedActor}</span>{' '}
                      {href ? (
                        <Link to={href} className="font-medium text-blue-700 hover:underline dark:text-blue-400">
                          {label}
                        </Link>
                      ) : (
                        <span className="font-medium text-slate-700 dark:text-slate-200">{label}</span>
                      )}
                    </p>
                    <time
                      title={formatDateTime(item.occurredAt)}
                      dateTime={item.occurredAt}
                      className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500"
                    >
                      {formatRelativeTime(item.occurredAt)}
                    </time>
                  </div>
                  {showSummary && (
                    <p
                      title={summaryText}
                      className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400"
                    >
                      {summaryText}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
