import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  InboxIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import { Link } from 'react-router';
import { useAuthContext } from 'app/contexts/auth/context';
import { useProject } from 'app/pages/projects/context/ProjectContext';
import PlaneAvatar from 'app/pages/projects/components/PlaneAvatar';
import { SegmentedProgress } from 'app/pages/projects/components/SegmentedProgress';
import { errorStatus } from 'src/features/kanban/errors';
import { myTasksPath } from 'src/features/my-tasks/myTasksQuery';
import { LoadingRows, SectionState } from 'src/features/project-overview/components/SectionState';
import { useOverviewRequest } from 'src/features/project-overview/hooks/useOverviewRequest';
import { PROJECT_ROLE_LABELS } from 'src/features/shared/types/project';
import { MemberWorkloadChart, StatusDistributionChart } from './ProgressCharts';
import {
  PROGRESS_COUNTS,
  PROGRESS_STATUSES,
  buildStatusSegments,
  canViewProjectProgress,
  canViewTeamProgress,
  formatCompletionRate,
  formatPercentShare,
  formatProgressTime,
  progressId,
  readProjectProgress,
  sortAndFilterMembers,
  summarizeTeamProgress,
} from './progress';

const linkClass = 'text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300';
const panelClass = 'rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900';

const MEMBER_FILTERS = [
  ['all', 'Tất cả'],
  ['active', 'Đang có việc'],
  ['overdue', 'Quá hạn'],
];

const SORT_OPTIONS = [
  ['workload', 'Khối lượng cao nhất'],
  ['completion', 'Tỷ lệ hoàn thành'],
  ['overdue', 'Quá hạn nhiều nhất'],
  ['name', 'Tên A–Z'],
];

function completionBarColor(rate) {
  if (rate >= 80) return 'bg-emerald-500';
  if (rate >= 40) return 'bg-blue-500';
  if (rate > 0) return 'bg-amber-500';
  return 'bg-slate-300 dark:bg-slate-700';
}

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

function CountCell({ columnKey, value }) {
  if (value === 0) {
    return (
      <td className="px-2.5 py-3 text-right tabular-nums text-slate-300 dark:text-slate-600">
        0
      </td>
    );
  }

  if (columnKey === 'overdueTasks') {
    return (
      <td className="px-2.5 py-3 text-right tabular-nums">
        <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900">
          {value}
        </span>
      </td>
    );
  }

  if (columnKey === 'done') {
    return (
      <td className="px-2.5 py-3 text-right tabular-nums">
        <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          {value}
        </span>
      </td>
    );
  }

  if (columnKey === 'review') {
    return (
      <td className="px-2.5 py-3 text-right tabular-nums">
        <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
          {value}
        </span>
      </td>
    );
  }

  if (columnKey === 'inProgress') {
    return (
      <td className="px-2.5 py-3 text-right font-medium tabular-nums text-blue-600 dark:text-blue-400">
        {value}
      </td>
    );
  }

  if (columnKey === 'totalTasks') {
    return (
      <td className="px-2.5 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        {value}
      </td>
    );
  }

  return (
    <td className="px-2.5 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
      {value}
    </td>
  );
}

function TeamProgress({ data, members, membersStatus, refreshProjectMetadata, readOnly = false }) {
  const [memberFilter, setMemberFilter] = useState('all');
  const [sortBy, setSortBy] = useState('workload');

  const activeFilter = readOnly ? 'all' : memberFilter;
  const activeSortBy = readOnly ? 'workload' : sortBy;

  const people = useMemo(
    () => new Map(members.map((member) => [progressId(member.id), member])),
    [members],
  );

  const summary = useMemo(
    () => summarizeTeamProgress(data.members, data.unassignedTaskCount, people),
    [data.members, data.unassignedTaskCount, people],
  );

  const chartRows = useMemo(
    () =>
      data.members.map((member) => {
        const person = people.get(progressId(member.userId));
        return {
          ...member,
          name: person?.name || member.userId,
        };
      }),
    [data.members, people],
  );

  const visibleMembers = useMemo(
    () => sortAndFilterMembers(data.members, people, { filter: activeFilter, sortBy: activeSortBy }),
    [data.members, people, activeFilter, activeSortBy],
  );

  const filterCounts = useMemo(
    () => ({
      all: data.members.length,
      active: data.members.filter((m) => m.totalTasks > 0).length,
      overdue: data.members.filter((m) => m.overdueTasks > 0).length,
    }),
    [data.members],
  );

  const hasOverdue = summary.overdueTasks > 0;
  const hasUnassigned = data.unassignedTaskCount > 0;

  return (
    <div className="space-y-4">
      <section aria-label="Tổng quan tiến độ đội nhóm" className={`${panelClass} space-y-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tổng quan tiến độ đội nhóm
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {summary.totalTasks > 0
                ? `${summary.done} / ${summary.totalTasks} lượt phân công đã hoàn thành`
                : 'Chưa có công việc nào được giao cho thành viên'}
            </p>
          </div>
          <span className="text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
            {formatCompletionRate(summary)}
          </span>
        </div>
        <SegmentedProgress data={buildStatusSegments(summary)} size="lg" />
        <StatusLegendStrip counts={summary} />
      </section>

      <section aria-label="Chỉ số tổng hợp" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={ClipboardDocumentListIcon}
          iconWrapClass="bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
          label="Tổng lượt được giao"
          value={summary.totalTasks}
          subtext={
            hasUnassigned ? (
              <span className="font-medium text-amber-700 dark:text-amber-300">
                Chưa giao: {data.unassignedTaskCount} việc cần phân bổ
              </span>
            ) : (
              'Chưa giao: 0 việc'
            )
          }
        />
        <KpiCard
          icon={ClockIcon}
          iconWrapClass="bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
          label="Còn mở"
          value={summary.openTasks}
          subtext={`${summary.inProgress} đang làm · ${summary.review} chờ duyệt · ${summary.todo} chưa bắt đầu`}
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
          value={summary.overdueTasks}
          subtext={
            hasOverdue ? (
              <span className="font-medium text-rose-600 dark:text-rose-400">
                {filterCounts.overdue} thành viên đang có việc quá hạn
              </span>
            ) : (
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                Đúng tiến độ, không có việc quá hạn
              </span>
            )
          }
        />
        <KpiCard
          icon={UsersIcon}
          iconWrapClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
          label="Thành viên đang có việc"
          value={`${summary.activeMembers}/${summary.totalMembers}`}
          subtext={
            summary.busiestMember
              ? `Tải cao nhất: ${summary.busiestMember.name} (${summary.busiestMember.totalTasks})`
              : 'Chưa có thành viên nào được giao việc'
          }
        />
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <StatusDistributionChart
            counts={summary}
            title="Cơ cấu trạng thái"
            subtitle="Tỷ trọng công việc theo từng giai đoạn xử lý"
          />
        </div>
        <div className="lg:col-span-7">
          <MemberWorkloadChart rows={chartRows} />
        </div>
      </div>

      <section aria-labelledby="team-progress" className={panelClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="team-progress" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tiến độ theo thành viên
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {visibleMembers.length}/{data.members.length}
            </span>
            {!readOnly && membersStatus === 'error' && (
              <button type="button" className={`cursor-pointer ${linkClass}`} onClick={refreshProjectMetadata}>
                Tải lại tên thành viên
              </button>
            )}
          </div>

          {!readOnly && data.members.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80"
                role="group"
                aria-label="Lọc thành viên"
              >
                {MEMBER_FILTERS.map(([key, label]) => {
                  const active = memberFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMemberFilter(key)}
                      aria-pressed={active}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {label}
                      <span className="ml-1 text-[11px] opacity-70 tabular-nums">
                        ({filterCounts[key]})
                      </span>
                    </button>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="sr-only">Sắp xếp thành viên</span>
                <select
                  aria-label="Sắp xếp thành viên"
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {SORT_OPTIONS.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        {data.members.length === 0 ? (
          <p className="border-t border-slate-200 px-4 py-6 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Dự án chưa có thành viên để thống kê.
          </p>
        ) : visibleMembers.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 border-t border-slate-200 px-4 py-8 text-center dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Không có thành viên nào khớp với bộ lọc hiện tại.
            </p>
            <button
              type="button"
              onClick={() => setMemberFilter('all')}
              className={`cursor-pointer ${linkClass}`}
            >
              Hiển thị tất cả thành viên
            </button>
          </div>
        ) : (
          <div
            className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-indigo-500"
            role="region"
            aria-labelledby="team-progress"
            tabIndex={0}
          >
            <table aria-labelledby="team-progress" className="w-full min-w-[58rem] table-auto text-sm">
              <thead className="border-y border-slate-200 bg-slate-50/90 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left font-semibold">Thành viên</th>
                  {PROGRESS_COUNTS.map(([key, label]) => (
                    <th key={key} scope="col" className="px-2.5 py-3 text-right font-semibold">{label}</th>
                  ))}
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Tỷ lệ hoàn thành</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleMembers.map((member) => {
                  const person = people.get(progressId(member.userId)) ?? { name: member.userId };
                  const clampedRate = Math.max(0, Math.min(100, member.completionRate));
                  return (
                    <tr
                      key={member.userId}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <th scope="row" className="px-4 py-3 text-left">
                        <div className="flex items-center gap-2.5">
                          <PlaneAvatar user={person} size="size-8" textSize="text-xs" />
                          <div className="min-w-0">
                            <span className="block truncate font-semibold text-slate-900 dark:text-slate-100">
                              {person.name || member.userId}
                            </span>
                            <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                              {PROJECT_ROLE_LABELS[member.role]}
                            </span>
                          </div>
                        </div>
                      </th>
                      {PROGRESS_COUNTS.map(([key]) => (
                        <CountCell key={key} columnKey={key} value={member[key]} />
                      ))}
                      <td
                        className="px-4 py-3 text-right"
                        title={member.totalTasks === 0 ? 'Chưa có công việc được giao' : undefined}
                      >
                        <div className="inline-flex items-center justify-end gap-2.5">
                          {member.totalTasks > 0 && (
                            <div
                              className="hidden h-2 w-20 overflow-hidden rounded-full bg-slate-100 sm:block dark:bg-slate-800"
                              aria-hidden="true"
                            >
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${completionBarColor(clampedRate)}`}
                                style={{ width: `${clampedRate}%` }}
                              />
                            </div>
                          )}
                          <span
                            className={`inline-block min-w-11 text-right font-semibold tabular-nums ${
                              member.totalTasks === 0
                                ? 'text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {formatCompletionRate(member)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t px-4 py-3 text-sm ${
            hasUnassigned
              ? 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200'
              : 'border-slate-200 bg-slate-50/50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <p className="inline-flex items-center gap-2">
            <InboxIcon
              className={`size-4 shrink-0 ${hasUnassigned ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'}`}
              aria-hidden="true"
            />
            <span>
              Công việc chưa giao{' '}
              <strong className="ml-1 tabular-nums">{data.unassignedTaskCount}</strong>
            </span>
          </p>
          {!readOnly && hasUnassigned && (
            <Link to="/projects/list" className={linkClass}>
              Đi tới danh sách công việc
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}

function PersonalProgress({ member, projectId }) {
  const hasOverdue = member.overdueTasks > 0;

  return (
    <div className="space-y-4">
      <section aria-labelledby="personal-progress" className={`${panelClass} space-y-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="personal-progress" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tiến độ của tôi
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {member.totalTasks > 0
                ? `${member.done} / ${member.totalTasks} công việc đã hoàn thành`
                : 'Bạn chưa có công việc được giao trong dự án này.'}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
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
                Đúng tiến độ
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
            subtitle="Tỷ lệ công việc theo từng trạng thái"
          />
        </div>
        <section className={`${panelClass} p-4 sm:p-5 lg:col-span-7`} aria-label="Chi tiết trạng thái công việc">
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
        </section>
      </div>
    </div>
  );
}

export default function ProjectProgressPage() {
  const {
    activeProjectId: projectId, currentUser, role, accessStatus, accessError,
    taskDataRevision, reloadTaskAccess, members, membersStatus, refreshProjectMetadata,
  } = useProject();
  const { logout } = useAuthContext();
  const userId = currentUser.id;
  const canView = accessStatus === 'ready' && canViewProjectProgress(role);
  const isReadOnly = role === 'VIEWER';
  const load = useMemo(() => {
    if (!projectId || !userId || !canView) return null;
    return (signal) => readProjectProgress(projectId, userId, role, signal);
  }, [projectId, userId, canView, role]);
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
    content = <SectionState status="empty" title="Chưa chọn dự án" message="Chọn một dự án để xem tiến độ." actions={<Link className={linkClass} to="/projects/home">Chọn dự án</Link>} />;
  } else if (accessStatus === 'loading' || isLoading) {
    content = <LoadingRows label="Đang tải tiến độ" />;
  } else if (status === 401) {
    content = <SectionState status="empty" title="Phiên đăng nhập đã hết hạn" message="Đăng nhập lại để xem tiến độ." actions={<button type="button" className={`cursor-pointer ${linkClass}`} onClick={logout}>Đăng nhập lại</button>} />;
  } else if (status === 403) {
    content = <SectionState status="empty" title="Bạn không có quyền xem tiến độ" message="Bạn có thể xem công việc chung nếu còn quyền trong dự án."
      actions={<Link className={linkClass} to="/projects/home">Chọn dự án khác</Link>} />;
  } else if (accessError || error) {
    const message = status === 404 ? 'Dự án hoặc dữ liệu tiến độ hiện không khả dụng.' : 'Chưa tải được tiến độ. Vui lòng thử lại.';
    content = <SectionState status="error" message={message} onRetry={refresh} />;
  } else if (data) {
    content = canViewTeamProgress(role)
      ? <TeamProgress data={data} members={members} membersStatus={membersStatus} refreshProjectMetadata={refreshProjectMetadata} readOnly={isReadOnly} />
      : <PersonalProgress member={data.member} projectId={projectId} />;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Tiến độ và khối lượng công việc</h1>
            {isReadOnly && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <EyeIcon className="size-3.5" aria-hidden="true" />
                Chỉ xem
              </span>
            )}
          </div>
          {data && !isLoading && !error && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Cập nhật lúc <time dateTime={data.generatedAt}>{formatProgressTime(data.generatedAt)}</time></p>
          )}
        </div>
        {canView && !isReadOnly && status !== 401 && (
          <button type="button" onClick={refresh} disabled={isLoading} className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100 disabled:cursor-wait disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <ArrowPathIcon className="size-4" aria-hidden="true" /> Làm mới
          </button>
        )}
      </header>
      {content}
    </div>
  );
}
