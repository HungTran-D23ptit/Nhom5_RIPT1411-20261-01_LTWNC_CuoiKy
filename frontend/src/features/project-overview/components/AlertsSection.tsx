import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import PlaneAvatar from 'app/pages/projects/components/PlaneAvatar';
import { PlaneStatusIcon } from 'app/pages/projects/components/PlaneStatusIcon';
import { STATUS_GROUPS } from 'src/features/kanban/constants';
import { errorStatus } from 'src/features/kanban/errors';
import { overviewErrorMessage } from '../errors';
import { useAlertGroup, type AlertGroup } from '../hooks/useAlertGroup';
import type { AlertType, ProjectAlert, ProjectMember } from '../types';
import { alertKey, alertLink, dueSoonLabel, formatDueDate, formatWindowEnd, overdueLabel } from '../utils';
import { LoadingRows, SectionState } from './SectionState';

const groups = {
  OVERDUE: { label: 'Quá hạn', empty: 'Không có công việc quá hạn', border: 'border-l-rose-500 dark:border-l-rose-500', tone: 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' },
  DUE_SOON: { label: 'Sắp đến hạn', empty: 'Không có công việc sắp đến hạn', border: 'border-l-orange-500 dark:border-l-orange-500', tone: 'bg-orange-50 text-orange-900 dark:bg-orange-950/60 dark:text-orange-200' },
  BLOCKED: { label: 'Bị chặn', empty: 'Không có công việc bị chặn', border: 'border-l-violet-500 dark:border-l-violet-500', tone: 'bg-violet-50 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200' },
  REQUIREMENT_WITHOUT_TASK: { label: 'Yêu cầu chưa có task', empty: 'Mọi yêu cầu đều đã có công việc', border: 'border-l-blue-500 dark:border-l-blue-500', tone: 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200' },
} satisfies Record<AlertType, { label: string; empty: string; border: string; tone: string }>;

const groupId = (type: AlertType) => `project-alert-${type.toLowerCase()}`;

function AlertRow({ alert, projectId, members, asOf }: {
  alert: ProjectAlert;
  projectId: string;
  members: ProjectMember[];
  asOf: string;
}) {
  const title = alert.title || 'Không có tiêu đề';
  const href = alertLink(projectId, alert);
  const linkClass = 'min-w-0 text-sm font-semibold wrap-break-word text-slate-800 hover:text-blue-700 hover:underline dark:text-slate-100 dark:hover:text-blue-300';
  if (alert.type === 'REQUIREMENT_WITHOUT_TASK') {
    return (
      <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
        <Link to={href} className={`${linkClass} line-clamp-2`}>{title}</Link>
        <Link to={href} aria-label={`Mở trang yêu cầu cho ${title}`} className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300">Mở trang yêu cầu</Link>
      </li>
    );
  }

  const { assigneeIds, status, dueDate } = alert;
  const assignees = assigneeIds.map((id) => members.find((member) => member.id === id) ?? { id, name: 'Thành viên' });
  const statusLabel = STATUS_GROUPS[status]?.label;
  let detail;
  if (alert.type === 'BLOCKED' && alert.blockedByTaskIds.length > 0) {
    detail = `Đang chờ ${alert.blockedByTaskIds.length} task tiền đề`;
  } else if (alert.type === 'OVERDUE' && dueDate) {
    detail = overdueLabel(dueDate, asOf);
  } else if (alert.type === 'DUE_SOON' && dueDate) {
    detail = dueSoonLabel(dueDate, asOf);
  }

  return (
    <li className="space-y-1.5 py-2.5">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        {alert.code && <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{alert.code}</span>}
        <Link to={href} className={`${linkClass} line-clamp-2`}>{title}</Link>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
        {statusLabel && <span className="inline-flex items-center gap-1"><PlaneStatusIcon stateGroup={status} columnId={undefined} />{statusLabel}</span>}
        {assignees.length ? (
          <div className="inline-flex items-center gap-1" role="group" aria-label={`Người thực hiện: ${assignees.map(({ name }) => name).join(', ')}`}>
            <div className="flex -space-x-1.5">
              {assignees.slice(0, 3).map((member) => (
                <PlaneAvatar key={member.id} user={member} name={member.name} avatar={undefined} title={member.name} />
              ))}
            </div>
            {assignees.length > 3 && <span>+{assignees.length - 3}</span>}
          </div>
        ) : <span>Chưa giao</span>}
        {dueDate && <time dateTime={dueDate}>Hạn {formatDueDate(dueDate)}</time>}
        {detail && <span className={`rounded-md px-1.5 py-0.5 font-medium ${groups[alert.type].tone}`}>{detail}</span>}
      </div>
      {alert.type === 'BLOCKED' && alert.unresolvedDependencyCount > 0 && (
        <p className="text-xs text-slate-600 dark:text-slate-400">{alert.unresolvedDependencyCount} tiền đề không còn tồn tại</p>
      )}
    </li>
  );
}

function AlertGroupCard({ group, projectId, members }: { group: AlertGroup; projectId: string; members: ProjectMember[] }) {
  const { type, data, count, error, isLoading, isLoadingMore, refresh, loadMore } = group;
  const { label, empty, border, tone } = groups[type];
  const id = groupId(type);

  return (
    <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} aria-busy={isLoading}
      className={`scroll-mt-4 rounded-lg border border-l-[3px] border-slate-200 p-3 dark:border-slate-800 ${border}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-1.5">
        <h3 id={`${id}-title`} className="flex items-center gap-2 text-sm font-semibold">
          {label}
          {count !== undefined && <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${tone}`}>{count}</span>}
        </h3>
        {type === 'DUE_SOON' && data?.dueSoonThrough && (
          <span className="text-xs text-slate-600 dark:text-slate-400">Đến hết {formatWindowEnd(data.dueSoonThrough)}</span>
        )}
      </header>
      <div className="mt-2">
        {!data && isLoading && <LoadingRows label={`Đang tải ${label.toLowerCase()}`} />}
        {data && (data.items.length > 0 ? (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.items.map((alert) => <AlertRow key={alertKey(alert)} alert={alert} projectId={projectId} members={members} asOf={data.generatedAt} />)}
          </ul>
        ) : <p className="text-xs text-slate-600 dark:text-slate-400">{empty}</p>)}
        {error && <SectionState status="error" message={overviewErrorMessage(error, 'alerts')} onRetry={errorStatus(error) === 403 ? undefined : refresh} />}
        {loadMore && (
          <button type="button" disabled={isLoading} onClick={loadMore}
            className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline disabled:cursor-default disabled:opacity-70 dark:text-blue-300">
            {isLoadingMore && <span aria-hidden="true" className="size-3 animate-spin rounded-full border border-current border-r-transparent" />}
            {isLoadingMore ? 'Đang tải thêm…' : 'Xem thêm'}
          </button>
        )}
      </div>
    </section>
  );
}

export function AlertsSection({ projectId, members, isOwner, refreshKey, reloadAccess }: {
  projectId: string;
  members: ProjectMember[];
  isOwner: boolean;
  refreshKey: number;
  reloadAccess: () => void;
}) {
  const overdue = useAlertGroup(projectId, 'OVERDUE', refreshKey);
  const dueSoon = useAlertGroup(projectId, 'DUE_SOON', refreshKey);
  const blocked = useAlertGroup(projectId, 'BLOCKED', refreshKey);
  const [hiddenAtRefresh, hideRequirements] = useState<number | null>(null);
  const showRequirements = isOwner && hiddenAtRefresh !== refreshKey;
  const requirements = useAlertGroup(projectId, 'REQUIREMENT_WITHOUT_TASK', refreshKey, showRequirements);
  const requirementsForbidden = errorStatus(requirements.error) === 403;

  useEffect(() => {
    if (requirementsForbidden) {
      hideRequirements(refreshKey);
      reloadAccess();
    }
  }, [requirementsForbidden, reloadAccess, refreshKey]);

  const visibleGroups = [overdue, dueSoon, blocked];
  if (showRequirements && !requirementsForbidden) visibleGroups.push(requirements);
  const allEmpty = visibleGroups.every(({ count, isLoading, error }) => count === 0 && !isLoading && !error);

  return (
    <section aria-labelledby="project-alerts-heading" className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h2 id="project-alerts-heading" className="text-base font-semibold">Cảnh báo</h2>
      <div className="flex flex-wrap gap-1.5" aria-label="Nhóm cảnh báo">
        {visibleGroups.map(({ type, count }) => (
          <a key={type} href={`#${groupId(type)}`} onClick={(event) => {
            const target = document.getElementById(groupId(type));
            if (!target) return;
            event.preventDefault();
            target.focus({ preventScroll: true });
            target.scrollIntoView({ block: 'start' });
          }} className={`rounded-md px-2 py-1 text-xs font-medium hover:underline ${groups[type].tone}`}>
            {groups[type].label}{count !== undefined && ` · ${count}`}
          </a>
        ))}
      </div>
      {allEmpty && <p className="text-sm text-slate-600 dark:text-slate-400">Dự án không có cảnh báo nào.</p>}
      {visibleGroups.map((group) => <AlertGroupCard key={group.type} group={group} projectId={projectId} members={members} />)}
    </section>
  );
}
