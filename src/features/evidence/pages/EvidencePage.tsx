import { PlusIcon } from '@heroicons/react/24/outline';
import { useCallback, useDeferredValue, useEffect, useMemo, useReducer, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useAuthContext } from 'app/contexts/auth/context';
import { Pager } from 'src/features/shared/components/Pager';
import { RoleGate } from 'src/features/shared/components/RoleGate';
import { fetchMyProjects } from 'src/features/shared/api/projects';
import { usePaginatedQuery } from 'src/features/shared/hooks/usePaginatedQuery';
import { useProjectRole } from 'src/features/shared/hooks/useProjectRole';
import { PROJECT_ROLE_LABELS } from 'src/features/shared/types/project';
import { listEvidence } from '../api';
import { EvidenceDetailDrawer } from '../components/EvidenceDetailDrawer';
import { EvidenceFilters } from '../components/EvidenceFilters';
import { EvidenceList } from '../components/EvidenceList';
import { SubmitEvidenceModal } from '../components/SubmitEvidenceModal';
import { ACTIVE_PROJECT_STORAGE_KEY } from '../constants';
import { EvidenceProjectProvider, useEvidenceProject } from '../context';
import type { Evidence, EvidenceListParams, EvidenceQuery } from '../types';
import { INITIAL_FILTERS, filtersReducer, matchesSearch, toEvidenceQuery } from '../utils';

export { ACTIVE_PROJECT_STORAGE_KEY };

const PAGE_SIZE = 20;
/** BE has no text search; when searching we pull the max page (100) and filter on the client. */
const SEARCH_PAGE_SIZE = 100;

function EvidenceWorkspace() {
  const { projectId, role, userId, roleIsProbed } = useEvidenceProject();
  const [filters, dispatch] = useReducer(filtersReducer, INITIAL_FILTERS);
  const search = useDeferredValue(filters.search);
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = searchParams.get('evidence');
  const [submitOpen, setSubmitOpen] = useState(false);

  const query = useMemo(() => toEvidenceQuery(filters, userId), [filters, userId]);
  const fetcher = useCallback(
    (params: EvidenceListParams, signal: AbortSignal) => listEvidence(projectId, params, signal),
    [projectId],
  );
  const list = usePaginatedQuery<Evidence, EvidenceQuery>(fetcher, {
    params: query,
    limit: search.trim() ? SEARCH_PAGE_SIZE : PAGE_SIZE,
  });
  const visible = useMemo(() => list.items.filter((item) => matchesSearch(item, search)), [list.items, search]);

  const openEvidence = useCallback(
    (id: string) =>
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('evidence', id);
        return next;
      }),
    [setSearchParams],
  );
  const closeEvidence = useCallback(
    () =>
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('evidence');
        return next;
      }),
    [setSearchParams],
  );

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Minh chứng</h1>
          <p className="text-xs text-slate-500">
            Nộp, theo dõi và duyệt minh chứng cho task / yêu cầu của dự án. Vai trò của bạn:{' '}
            <b>{role ? PROJECT_ROLE_LABELS[role] : '—'}</b>
            {roleIsProbed && <span className="text-slate-400"> (xác định qua quyền truy cập)</span>}
          </p>
        </div>
        <RoleGate role={role} allow={['OWNER', 'MEMBER']}>
          {({ allowed, reason }) => (
            <button
              type="button"
              disabled={!allowed}
              title={reason ?? undefined}
              onClick={() => setSubmitOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
            >
              <PlusIcon className="h-4 w-4" /> Nộp minh chứng
            </button>
          )}
        </RoleGate>
      </header>

      <EvidenceFilters value={filters} dispatch={dispatch} />
      {search.trim() && (
        <p className="text-[11px] text-slate-400">
          Đang tìm trong tối đa {SEARCH_PAGE_SIZE} minh chứng mỗi trang khớp các bộ lọc khác.
        </p>
      )}

      {list.error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {list.error}
          <button type="button" onClick={list.refetch} className="rounded-md border border-rose-300 px-2 py-1 text-xs font-medium">
            Thử lại
          </button>
        </div>
      ) : list.isLoading && list.items.length === 0 ? (
        <div className="space-y-2" aria-busy="true" aria-label="Đang tải minh chứng">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      ) : list.isEmpty || visible.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
          {list.isEmpty && !search.trim() ? 'Chưa có minh chứng nào khớp bộ lọc.' : 'Không tìm thấy minh chứng phù hợp.'}
        </div>
      ) : (
        <div className={list.isLoading ? 'opacity-60' : undefined}>
          <EvidenceList items={visible} onOpen={openEvidence} />
        </div>
      )}

      {list.meta.total > 0 && <Pager meta={list.meta} page={list.page} onChange={list.setPage} disabled={list.isLoading} />}

      {submitOpen && (
        <SubmitEvidenceModal
          open={submitOpen}
          onClose={() => setSubmitOpen(false)}
          onSubmitted={(evidence) => {
            setSubmitOpen(false);
            list.refetch();
            openEvidence(evidence.id);
          }}
        />
      )}
      <EvidenceDetailDrawer evidenceId={openId} onClose={closeEvidence} onOpen={openEvidence} onChanged={list.refetch} />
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
        onChange={(event) => navigate(`/projects/${event.target.value}/evidence`)}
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

/** Route-level RBAC: non-members never reach the evidence workspace. */
export default function EvidencePage() {
  const { projectId = '' } = useParams<{ projectId: string }>();
  const { user: authUser } = useAuthContext();
  const { role, userId, isLoading, error, source } = useProjectRole(projectId);

  useEffect(() => {
    if (projectId) localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, projectId);
  }, [projectId]);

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

  const currentUserName =
    authUser?.name ||
    [authUser?.firstName, authUser?.lastName].filter(Boolean).join(' ').trim() ||
    authUser?.email ||
    null;

  return (
    <EvidenceProjectProvider
      key={projectId}
      projectId={projectId}
      role={role}
      userId={userId}
      currentUserName={currentUserName}
      roleIsProbed={source === 'probe'}
    >
      <ProjectSwitcher projectId={projectId} />
      <EvidenceWorkspace />
    </EvidenceProjectProvider>
  );
}
