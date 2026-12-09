import { useEffect, useMemo, useRef } from 'react';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import { Link } from 'react-router';
import { useAuthContext } from 'app/contexts/auth/context';
import { useProject } from 'app/pages/projects/context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import PlaneAvatar from 'app/pages/projects/components/PlaneAvatar';
import { SegmentedProgress } from 'app/pages/projects/components/SegmentedProgress';
import { errorStatus } from 'src/features/kanban/errors';
import { myTasksPath } from 'src/features/my-tasks/myTasksQuery';
import { LoadingRows, SectionState } from 'src/features/project-overview/components/SectionState';
import { useOverviewRequest } from 'src/features/project-overview/hooks/useOverviewRequest';
import { PROJECT_ROLE_LABELS } from 'src/features/shared/types/project';
import { StatusDistributionChart } from './ProgressCharts';
import {
  PROGRESS_STATUSES,
  buildStatusSegments,
  canFetchPersonalProgress,
  formatCompletionRate,
  formatPercentShare,
  formatProgressTime,
  readProjectProgress,
} from './progress';

const linkClass = 'text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300';
const panelClass = 'rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900';

const createEmptyPersonalProgress = (userId) => ({
  userId: userId || '',
  totalTasks: 0,
  todo: 0,
  inProgress: 0,
  review: 0,
  done: 0,
  openTasks: 0,
  overdueTasks: 0,
  completionRate: 0,
});

function KpiCard({ icon: Icon, iconWrapClass, label, value, subtext, cardClass = '' }) {
  return (
    <div className={`${panelClass} p-4 ${cardClass}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
            {value}
          </p>
        </div>
        <div className={`shrink-0 rounded-lg p-2 ${iconWrapClass}`} aria-hidden="true">
          <Icon className="size-5" />
        </div>
      </div>
      {subtext && (
        <p className="mt-2 truncate text-xs text-slate-500 dark:text-slate-400" title={typeof subtext === 'string' ? subtext : undefined}>
          {subtext}
        </p>
      )}
    </div>
  );
}

function StatusLegendStrip({ counts }) {
  const total = counts?.totalTasks ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
      {PROGRESS_STATUSES.map((status) => {
        const value = counts?.[status.key] ?? 0;
        return (
          <span key={status.key} className="inline-flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${status.dotClass}`} aria-hidden="true" />
            <span>{status.label}:</span>
            <strong className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {value}
            </strong>
            <span className="text-slate-400 dark:text-slate-500">
              ({formatPercentShare(value, total)})
            </span>
          </span>
        );
      })}
    </div>
  );
}

function PersonalProgress({ member, projectId, currentUser, role }) {
  const hasOverdue = member.overdueTasks > 0;
  const roleLabel = role ? PROJECT_ROLE_LABELS[role] : null;
  const displayName = currentUser?.name?.trim();

  return (
    <div className="space-y-4">
      <section aria-labelledby="personal-progress" className={`${panelClass} space-y-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {displayName && (
              <PlaneAvatar user={currentUser} size="size-10" textSize="text-sm" />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="personal-progress" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Tiến độ của tôi
                </h2>
                {displayName && (
                  <span className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                    · {displayName}
                  </span>
                )}
                {roleLabel && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {roleLabel}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {member.totalTasks > 0
                  ? `${member.done} / ${member.totalTasks} công việc đã hoàn thành`
                  : 'Bạn chưa có công việc được giao trong dự án này.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span
              className="text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100"
              title={member.totalTasks === 0 ? 'Chưa có công việc được giao' : undefined}
            >
              {formatCompletionRate(member)}
            </span>
            <Link to={myTasksPath(projectId)} className={linkClass}>
              Xem việc của tôi
            </Link>
          </div>
        </div>
        <SegmentedProgress data={buildStatusSegments(member)} size="lg" />
        <StatusLegendStrip counts={member} />
      </section>

      <section aria-label="Chỉ số cá nhân" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={ClipboardDocumentListIcon}
          iconWrapClass="bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
          label="Tổng được giao"
          value={member.totalTasks}
          subtext={`${member.todo} chưa bắt đầu · ${member.inProgress} đang làm`}
        />
        <KpiCard
          icon={ClockIcon}
          iconWrapClass="bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
          label="Còn mở"
          value={member.openTasks}
          subtext={member.review > 0 ? `${member.review} công việc đang chờ duyệt` : 'Không có việc chờ duyệt'}
        />
        <KpiCard
          icon={CheckCircleIcon}
          iconWrapClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          label="Hoàn thành"
          value={member.done}
          subtext={`Tỷ lệ hoàn thành: ${formatCompletionRate(member)}`}
        />
        <KpiCard
          icon={ExclamationTriangleIcon}
          iconWrapClass={
            hasOverdue
              ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
              : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
          }
          cardClass={hasOverdue ? 'border-rose-200 dark:border-rose-900/70' : ''}
          label="Quá hạn"
          value={member.overdueTasks}
          subtext={
            hasOverdue ? (
              <span className="font-medium text-rose-600 dark:text-rose-400">
                Cần ưu tiên xử lý sớm
              </span>
            ) : (
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                Đúng tiến độ, không có việc quá hạn
              </span>
            )
          }
        />
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <StatusDistributionChart
            counts={member}
            title="Phân bổ công việc của tôi"
            subtitle="Tỷ lệ công việc theo từng giai đoạn xử lý"
          />
        </div>
        <section
          className={`${panelClass} flex h-full flex-col justify-between p-4 sm:p-5 lg:col-span-7`}
          aria-label="Chi tiết trạng thái công việc"
        >
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Chi tiết theo trạng thái
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Số lượng và tỷ trọng công việc hiện có của bạn
            </p>
            <div className="mt-4 space-y-3.5">
              {PROGRESS_STATUSES.map((status) => {
                const count = member[status.key] ?? 0;
                const pct = member.totalTasks > 0 ? Math.round((count / member.totalTasks) * 100) : 0;
                return (
                  <div key={status.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                        <span className={`size-2.5 rounded-full ${status.dotClass}`} aria-hidden="true" />
                        {status.label}
                      </span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {count} việc{' '}
                        <span className="font-normal text-slate-400 dark:text-slate-500">
                          ({formatPercentShare(count, member.totalTasks)})
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: status.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              Đang còn mở:{' '}
              <strong className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {member.openTasks} việc
              </strong>
            </span>
            {hasOverdue ? (
              <span className="font-medium text-rose-600 dark:text-rose-400">
                {member.overdueTasks} việc quá hạn cần ưu tiên
              </span>
            ) : (
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                Không có việc quá hạn
              </span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function ProjectProgressPage() {
  const {
    activeProjectId: projectId,
    currentUser,
    role,
    accessStatus,
    accessError,
    taskDataRevision,
    reloadTaskAccess,
    hasProjectPermission,
  } = useProject();
  const { logout } = useAuthContext();
  const userId = currentUser.id;
  const hasTaskRead =
    typeof hasProjectPermission === 'function'
      ? hasProjectPermission(PROJECT_PERMISSION.TASK_READ)
      : true;
  const isViewer = accessStatus === 'ready' && role === 'VIEWER' && hasTaskRead;
  const canView = accessStatus === 'ready' && canFetchPersonalProgress(role) && hasTaskRead;
  const load = useMemo(() => {
    if (!projectId || !userId || !canView) return null;
    return (signal) => readProjectProgress(projectId, userId, signal);
  }, [projectId, userId, canView]);
  const { data, error, isLoading } = useOverviewRequest(load, taskDataRevision);
  const progressStatus = errorStatus(error);
  const scope = JSON.stringify([projectId, userId]);
  const recheckedScope = useRef(null);

  useEffect(() => {
    if (data && !error) recheckedScope.current = null;
    if (progressStatus === 403 && recheckedScope.current !== scope) {
      recheckedScope.current = scope;
      reloadTaskAccess();
    }
  }, [data, error, progressStatus, scope, reloadTaskAccess]);

  const refresh = () => {
    recheckedScope.current = null;
    reloadTaskAccess();
  };

  const status = errorStatus(accessError) ?? progressStatus;
  let content;
  if (!projectId) {
    content = (
      <SectionState
        status="empty"
        title="Chưa chọn dự án"
        message="Chọn một dự án để xem tiến độ cá nhân."
        actions={<Link className={linkClass} to="/projects/home">Chọn dự án</Link>}
      />
    );
  } else if (accessStatus === 'loading' || isLoading) {
    content = <LoadingRows label="Đang tải tiến độ" />;
  } else if (status === 401) {
    content = (
      <SectionState
        status="empty"
        title="Phiên đăng nhập đã hết hạn"
        message="Đăng nhập lại để xem tiến độ."
        actions={<button type="button" className={`cursor-pointer ${linkClass}`} onClick={logout}>Đăng nhập lại</button>}
      />
    );
  } else if (isViewer) {
    content = (
      <PersonalProgress
        member={createEmptyPersonalProgress(userId)}
        projectId={projectId}
        currentUser={currentUser}
        role={role}
      />
    );
  } else if (status === 403 || (accessStatus === 'ready' && !canView)) {
    content = (
      <SectionState
        status="empty"
        title="Bạn không có quyền xem tiến độ"
        message="Bạn có thể xem công việc chung nếu còn quyền trong dự án."
        actions={<Link className={linkClass} to="/projects/home">Chọn dự án khác</Link>}
      />
    );
  } else if (accessError || error) {
    const message = status === 404
      ? 'Dự án hoặc dữ liệu tiến độ hiện không khả dụng.'
      : 'Chưa tải được tiến độ. Vui lòng thử lại.';
    content = <SectionState status="error" message={message} onRetry={refresh} />;
  } else if (data) {
    content = (
      <PersonalProgress
        member={data.member}
        projectId={projectId}
        currentUser={currentUser}
        role={role}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Tiến độ cá nhân</h1>
          {data && !isLoading && !error && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Cập nhật lúc <time dateTime={data.generatedAt}>{formatProgressTime(data.generatedAt)}</time>
            </p>
          )}
        </div>
        {canView && status !== 401 && (
          <button
            type="button"
            onClick={refresh}
            disabled={isLoading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100 disabled:cursor-wait disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <ArrowPathIcon className="size-4" aria-hidden="true" /> Làm mới
          </button>
        )}
      </header>
      {content}
    </div>
  );
}
