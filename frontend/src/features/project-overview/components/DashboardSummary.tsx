import { Link } from 'react-router';
import { CalendarDaysIcon, ClockIcon } from '@heroicons/react/24/outline';
import { PlaneStatusIcon } from 'app/pages/projects/components/PlaneStatusIcon';
import { SegmentedProgress } from 'app/pages/projects/components/SegmentedProgress';
import { Skeleton } from 'components/UI/Skeleton';
import { errorStatus } from 'src/features/kanban/errors';
import { overviewErrorMessage } from '../errors';
import type { useProjectDashboard } from '../hooks/useProjectDashboard';
import type { Dashboard } from '../types';
import { formatPercent } from '../utils';
import { SectionState } from './SectionState';

const statuses = [
  { id: 'todo', name: 'Chưa làm', group: 'TODO', color: '#3f76ff' },
  { id: 'inProgress', name: 'Đang làm', group: 'IN_PROGRESS', color: '#f59e0b' },
  { id: 'review', name: 'Chờ duyệt', group: 'REVIEW', color: '#8b5cf6' },
  { id: 'done', name: 'Hoàn thành', group: 'DONE', color: '#46a758' },
] as const;

const panel = 'rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';

function ProgressOverview({ dashboard }: { dashboard: Dashboard }) {
  return (
    <div className={`${panel} space-y-3 p-4`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">Tiến độ tổng</h2>
        <span className="text-xl font-bold tabular-nums">
          {dashboard.totalTasks === 0 ? '—' : formatPercent(dashboard.completionRate)}
        </span>
      </div>
      <SegmentedProgress data={statuses.map((status) => ({ ...status, value: dashboard.tasksByStatus[status.id] }))} size="lg" />
    </div>
  );
}

function StatusStatCards({ dashboard }: { dashboard: Dashboard }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      <div className={`${panel} border-blue-200 p-3 dark:border-blue-900`}>
        <dt className="text-xs font-semibold text-blue-700 dark:text-blue-300">Tổng công việc</dt>
        <dd className="mt-1 text-2xl font-semibold tabular-nums">{dashboard.totalTasks}</dd>
      </div>
      {statuses.map(({ id, name, group }) => (
        <div key={id} className={`${panel} p-3`}>
          <dt className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <PlaneStatusIcon stateGroup={group} columnId={undefined} /> {name}
          </dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{dashboard.tasksByStatus[id]}</dd>
        </div>
      ))}
    </dl>
  );
}

function ScheduleStatCards({ dashboard }: { dashboard: Dashboard }) {
  const { todo, inProgress, review } = dashboard.tasksByStatus;
  const overdue = dashboard.overdueTasks.count;
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-semibold">Tiến độ theo hạn</h2>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div className={`${panel} p-3`} title="Quá hạn chỉ tính công việc chưa hoàn thành và không cộng thêm vào tổng.">
          <dt className={`flex items-center gap-1.5 text-sm font-semibold ${overdue ? 'text-rose-700 dark:text-rose-300' : 'text-slate-600 dark:text-slate-300'}`}>
            <ClockIcon className="size-4" aria-hidden="true" /> Quá hạn
          </dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-2">
            <strong className="text-xl tabular-nums">{overdue}</strong>
            <span className="text-xs text-slate-600 dark:text-slate-400">trong số {todo + inProgress + review} công việc chưa hoàn thành</span>
          </dd>
        </div>
        <div className={`${panel} p-3`}>
          <dt className="flex items-center gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-300">
            <CalendarDaysIcon className="size-4" aria-hidden="true" /> Hoàn thành trễ
          </dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-2">
            <strong className="text-xl tabular-nums">{dashboard.completedLateTasks.count}</strong>
            <span className="text-xs text-slate-600 dark:text-slate-400">đã xong nhưng sau hạn</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function DashboardSummary({ dashboard, projectId, onCreate }: {
  dashboard: ReturnType<typeof useProjectDashboard>;
  projectId: string;
  onCreate?: () => void;
}) {
  const { data, error, isLoading, reload } = dashboard;
  if (error) {
    return <SectionState status="error" message={overviewErrorMessage(error, 'dashboard')} onRetry={errorStatus(error) === 403 ? undefined : reload} />;
  }
  if (!data) {
    return (
      <div role="status" aria-label="Đang tải thống kê" className="space-y-2">
        <Skeleton className="h-21 rounded-xl" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-19 rounded-xl" />)}
        </div>
      </div>
    );
  }
  return (
    <section aria-label="Thống kê công việc" aria-busy={isLoading} className="space-y-3">
      <ProgressOverview dashboard={data} />
      {data.totalTasks === 0 ? (
        <SectionState status="empty" title="Dự án chưa có công việc nào" message="Tiến độ sẽ hiển thị khi dự án có công việc."
          actions={onCreate && (
            <Link to={`/projects/${encodeURIComponent(projectId)}/kanban`} onClick={onCreate}
              className="inline-flex rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
              Tạo công việc
            </Link>
          )} />
      ) : (
        <>
          <StatusStatCards dashboard={data} />
          <ScheduleStatCards dashboard={data} />
        </>
      )}
    </section>
  );
}
