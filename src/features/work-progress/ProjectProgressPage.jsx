import { useEffect, useMemo, useRef } from 'react';
import { ArrowPathIcon } from '@heroicons/react/24/outline';
import { Link } from 'react-router';
import { useAuthContext } from 'app/contexts/auth/context';
import { useProject } from 'app/pages/projects/context/ProjectContext';
import PlaneAvatar from 'app/pages/projects/components/PlaneAvatar';
import { errorStatus } from 'src/features/kanban/errors';
import { myTasksPath } from 'src/features/my-tasks/myTasksQuery';
import { LoadingRows, SectionState } from 'src/features/project-overview/components/SectionState';
import { useOverviewRequest } from 'src/features/project-overview/hooks/useOverviewRequest';
import { PROJECT_ROLE_LABELS } from 'src/features/shared/types/project';
import {
  PROGRESS_COUNTS, canViewProjectProgress, formatCompletionRate, formatProgressTime, progressId, readProjectProgress,
} from './progress';

const linkClass = 'text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300';
const panelClass = 'rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';

function TeamProgress({ data, members, membersStatus, refreshProjectMetadata }) {
  const people = new Map(members.map((member) => [progressId(member.id), member]));

  return (
    <section aria-labelledby="team-progress" className={panelClass}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <h2 id="team-progress" className="text-sm font-semibold">Tiến độ theo thành viên</h2>
        {membersStatus === 'error' && (
          <button type="button" className={`cursor-pointer ${linkClass}`} onClick={refreshProjectMetadata}>Tải lại tên thành viên</button>
        )}
      </div>
      {data.members.length > 0 ? (
        <div className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-indigo-500" role="region" aria-labelledby="team-progress" tabIndex={0}>
          <table aria-labelledby="team-progress" className="w-full min-w-[54rem] table-auto text-sm">
            <thead className="border-y border-slate-200 bg-slate-50 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <tr>
                <th scope="col" className="px-4 py-3 text-left font-semibold">Thành viên</th>
                {PROGRESS_COUNTS.map(([key, label]) => (
                  <th key={key} scope="col" className="px-2 py-3 text-right font-semibold">{label}</th>
                ))}
                <th scope="col" className="px-4 py-3 text-right font-semibold">Tỷ lệ hoàn thành</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.members.map((member) => {
                const person = people.get(progressId(member.userId)) ?? { name: member.userId };
                return (
                  <tr key={member.userId}>
                    <th scope="row" className="px-4 py-3 text-left">
                      <div className="flex items-center gap-2">
                        <PlaneAvatar user={person} size="size-7" textSize="text-xs" />
                        <div>
                          <span className="block font-semibold">{person.name || member.userId}</span>
                          <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">{PROJECT_ROLE_LABELS[member.role]}</span>
                        </div>
                      </div>
                    </th>
                    {PROGRESS_COUNTS.map(([key]) => (
                      <td key={key} className="px-2 py-3 text-right tabular-nums">{member[key]}</td>
                    ))}
                    <td className="px-4 py-3 text-right font-medium tabular-nums" title={member.totalTasks === 0 ? 'Chưa có công việc được giao' : undefined}>
                      {formatCompletionRate(member)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="border-t border-slate-200 px-4 py-6 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">Dự án chưa có thành viên để thống kê.</p>
      )}
      <p className="border-t border-slate-200 px-4 py-3 text-sm dark:border-slate-800">
        Công việc chưa giao <strong className="ml-1 tabular-nums">{data.unassignedTaskCount}</strong>
      </p>
    </section>
  );
}

function PersonalProgress({ member, projectId }) {
  return (
    <section aria-labelledby="personal-progress" className={`${panelClass} p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="personal-progress" className="text-sm font-semibold">Tiến độ của tôi</h2>
        <Link to={myTasksPath(projectId)} className={linkClass}>Xem việc của tôi</Link>
      </div>
      {member.totalTasks === 0 && (
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Bạn chưa có công việc được giao trong dự án này.</p>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[...PROGRESS_COUNTS.map(([key, label]) => [label, member[key]]), ['Tỷ lệ hoàn thành', formatCompletionRate(member)]].map(([label, value]) => (
          <div key={label} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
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
  } else if (status === 403 || role === 'VIEWER') {
    content = <SectionState status="empty" title="Bạn không có quyền xem tiến độ" message="Bạn có thể xem công việc chung nếu còn quyền trong dự án."
      actions={role === 'VIEWER' ? <Link className={linkClass} to="/projects/list">Danh sách công việc</Link> : <Link className={linkClass} to="/projects/home">Chọn dự án khác</Link>} />;
  } else if (accessError || error) {
    const message = status === 404 ? 'Dự án hoặc dữ liệu tiến độ hiện không khả dụng.' : 'Chưa tải được tiến độ. Vui lòng thử lại.';
    content = <SectionState status="error" message={message} onRetry={refresh} />;
  } else if (data) {
    content = role === 'OWNER'
      ? <TeamProgress data={data} members={members} membersStatus={membersStatus} refreshProjectMetadata={refreshProjectMetadata} />
      : <PersonalProgress member={data.member} projectId={projectId} />;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Tiến độ và khối lượng công việc</h1>
          {data && !isLoading && !error && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Cập nhật lúc <time dateTime={data.generatedAt}>{formatProgressTime(data.generatedAt)}</time></p>
          )}
        </div>
        {canView && status !== 401 && (
          <button type="button" onClick={refresh} disabled={isLoading} className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100 disabled:cursor-wait disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <ArrowPathIcon className="size-4" aria-hidden="true" /> Làm mới
          </button>
        )}
      </header>
      {content}
    </div>
  );
}
