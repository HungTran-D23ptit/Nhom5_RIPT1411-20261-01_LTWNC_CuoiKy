import { ArrowPathIcon, UsersIcon } from '@heroicons/react/24/outline';
import { Skeleton } from 'components/UI/Skeleton';
import { PROJECT_ROLE_LABELS, type ProjectRole } from 'src/features/shared/types/project';
import type { ProjectInfo } from '../types';

export function ProjectHeaderCard({ project, memberCount, role, status, isRefreshing, onRefresh, loading }: {
  project: ProjectInfo | null;
  memberCount: number;
  role?: ProjectRole;
  status?: string;
  isRefreshing: boolean;
  onRefresh: () => void;
  loading: boolean;
}) {
  const isClosed = Boolean(status && status !== 'ACTIVE');
  return (
    <header className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <h1 className="text-sm font-semibold text-slate-600 dark:text-slate-300">Tổng quan dự án</h1>
          {loading ? <Skeleton className="h-8 w-44 rounded-lg" /> : (
            <>
              {project?.name && <p className="text-2xl font-semibold wrap-break-word text-slate-900 dark:text-slate-100">{project.name}</p>}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                {project?.identifier && <span className="rounded-md bg-slate-100 px-2 py-1 font-mono dark:bg-slate-800">{project.identifier}</span>}
                {status && <span className={`rounded-md px-2 py-1 font-medium ${isClosed ? 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'}`}>
                  {isClosed ? 'Đã đóng' : 'Đang hoạt động'}
                </span>}
                {role && <span className="rounded-md bg-slate-100 px-2 py-1 dark:bg-slate-800">{PROJECT_ROLE_LABELS[role]}</span>}
                <span className="inline-flex items-center gap-1"><UsersIcon aria-hidden="true" className="size-4" /> {memberCount} thành viên</span>
              </div>
            </>
          )}
          {project?.description && <p className="max-w-3xl text-sm whitespace-pre-line wrap-break-word text-slate-600 dark:text-slate-300">{project.description}</p>}
        </div>
        <button type="button" onClick={onRefresh} disabled={isRefreshing}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:cursor-default disabled:opacity-70 dark:border-slate-700 dark:hover:bg-slate-800">
          <ArrowPathIcon aria-hidden="true" className={`size-4 ${isRefreshing ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </div>
      {isClosed && <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">Dự án đã đóng, chỉ xem.</p>}
    </header>
  );
}
