import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ACTIVE_PROJECT_STORAGE_KEY } from 'src/features/evidence/constants';
import { fetchMyProjects } from 'src/features/shared/api/projects';
import { Pager } from 'src/features/shared/components/Pager';
import { usePaginatedQuery } from 'src/features/shared/hooks/usePaginatedQuery';
import { useProjectRole } from 'src/features/shared/hooks/useProjectRole';
import { PROJECT_ROLE_LABELS } from 'src/features/shared/types/project';
import { listActivities } from '../api';
import { ActivityFilters, type ActorOption } from '../components/ActivityFilters';
import { ActivityList } from '../components/ActivityList';
import type { Activity, ActivityListParams, ActivityQuery } from '../types';
import { INITIAL_FILTERS, filtersReducer, toActivityQuery } from '../utils';

const PAGE_SIZE = 20;

function ActivityWorkspace({
  projectId,
  roleLabel,
  actors,
}: {
  projectId: string;
  roleLabel: string;
  actors: ActorOption[];
}) {
  const [filters, dispatch] = useReducer(filtersReducer, INITIAL_FILTERS);
  const query = useMemo(() => toActivityQuery(filters), [filters]);
  const fetcher = useCallback(
    (params: ActivityListParams, signal: AbortSignal) => listActivities(projectId, params, signal),
    [projectId],
  );
  const list = usePaginatedQuery<Activity, ActivityQuery>(fetcher, {
    params: query,
    limit: PAGE_SIZE,
  });

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Nhật ký hoạt động</h1>
        <p className="text-xs text-slate-500">
          Theo dõi các sự kiện gần đây trong dự án. Vai trò của bạn: <b>{roleLabel}</b>
        </p>
      </header>

      <ActivityFilters value={filters} dispatch={dispatch} actors={actors} />

      {list.error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {list.error}
          <button type="button" onClick={list.refetch} className="rounded-md border border-rose-300 px-2 py-1 text-xs font-medium">
            Thử lại
          </button>
        </div>
      ) : list.isLoading && list.items.length === 0 ? (
        <div className="space-y-2" aria-busy="true" aria-label="Đang tải nhật ký">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      ) : list.isEmpty ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
          Chưa có hoạt động nào khớp bộ lọc.
        </div>
      ) : (
        <div className={list.isLoading ? 'opacity-60' : undefined}>
          <ActivityList items={list.items} />
        </div>
      )}

      {list.meta.total > 0 && <Pager meta={list.meta} page={list.page} onChange={list.setPage} disabled={list.isLoading} />}
    </div>
  );
}

function ProjectSwitcher({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const [projectIds, setProjectIds] = useState<string[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetchMyProjects(controller.signal)
      .then((mine) => setProjectIds(mine.projectIds))
      .catch(() => setProjectIds([]));
    return () => controller.abort();
  }, []);
  if (projectIds.length < 2) return null;
  return (
    <label className="flex items-center gap-2 px-4 pt-4 text-xs text-slate-500 sm:px-6">
      Dự án
      <select
        value={projectId}
        onChange={(event) => navigate(`/projects/${event.target.value}/activity`)}
        className="h-8 rounded-md border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-[#0b1220]"
      >
        {projectIds.map((id) => (
          <option key={id} value={id}>
            {id}
          </option>
        ))}
      </select>
    </label>
  );
}

function actorsFromList(items: Activity[]): ActorOption[] {
  const map = new Map<string, string>();
  for (const item of items) {
    if (!map.has(item.actorId)) {
      map.set(item.actorId, item.actorName?.trim() || `#${item.actorId.slice(-6)}`);
    }
  }
  return [...map.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

/** Route-level RBAC: non-members never reach the activity workspace. */
export default function ActivityPage() {
  const { projectId = '' } = useParams<{ projectId: string }>();
  const { role, isLoading, error } = useProjectRole(projectId);
  const [seedActors, setSeedActors] = useState<ActorOption[]>([]);

  useEffect(() => {
    if (projectId) localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, projectId);
  }, [projectId]);

  useEffect(() => {
    if (!projectId || !role) return undefined;
    const controller = new AbortController();
    listActivities(projectId, { page: 1, limit: 50 }, controller.signal)
      .then((page) => setSeedActors(actorsFromList(page.items)))
      .catch(() => setSeedActors([]));
    return () => controller.abort();
  }, [projectId, role]);

  if (isLoading) return <p className="p-6 text-sm text-slate-400">Đang kiểm tra quyền truy cập dự án…</p>;
  if (error) {
    return (
      <p role="alert" className="p-6 text-sm text-rose-600">
        {error}
      </p>
    );
  }
  if (!role) {
    return (
      <div className="p-6">
        <h1 className="text-base font-semibold text-slate-800 dark:text-slate-100">403 — Không có quyền truy cập</h1>
        <p className="text-sm text-slate-500">Bạn không phải thành viên của dự án này.</p>
      </div>
    );
  }

  return (
    <>
      <ProjectSwitcher projectId={projectId} />
      <ActivityWorkspace projectId={projectId} roleLabel={PROJECT_ROLE_LABELS[role]} actors={seedActors} />
    </>
  );
}
