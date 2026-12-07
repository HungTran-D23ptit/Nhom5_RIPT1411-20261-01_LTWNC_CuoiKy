import { useCallback, useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowPathIcon, ArrowRightIcon } from '@heroicons/react/24/outline';
import { listActivities } from 'src/features/activity/api';
import { actionLabel, actorDisplay, formatDateTime, formatRelativeTime } from 'src/features/activity/utils';
import { errorStatus } from 'src/features/kanban/errors';
import { overviewErrorMessage } from '../errors';
import { useOverviewRequest } from '../hooks/useOverviewRequest';
import { activityLink } from '../utils';
import { LoadingRows, SectionState } from './SectionState';

export function RecentActivityCard({ projectId, isMember, isCheckingAccess, accessError, refreshKey, reloadAccess }: {
  projectId: string;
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
            const label = <>{actionLabel(item.action)}{typeof code === 'string' && code && <span className="ml-1 font-mono text-xs">{code}</span>}</>;
            return (
              <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5 text-sm">
                <p className="min-w-0 wrap-break-word text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{item.actorName?.trim() ? actorDisplay(item) : 'Một thành viên'}</span>{' '}
                  {href ? <Link to={href} className="text-blue-700 hover:underline dark:text-blue-300">{label}</Link> : label}
                </p>
                <time title={formatDateTime(item.occurredAt)} dateTime={item.occurredAt} className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                  {formatRelativeTime(item.occurredAt)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
