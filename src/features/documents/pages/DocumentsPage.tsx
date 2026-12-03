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
import { listDocuments } from '../api';
import { DocumentDetailDrawer } from '../components/DocumentDetailDrawer';
import { DocumentFilters } from '../components/DocumentFilters';
import { DocumentList } from '../components/DocumentList';
import { DocumentUploadModal } from '../components/DocumentUploadModal';
import { ACTIVE_PROJECT_STORAGE_KEY, PAGE_SIZE } from '../constants';
import { DocumentsProjectProvider, useDocumentsProject } from '../context';
import type { DocumentListParams, DocumentQuery, ProjectDocument } from '../types';
import { INITIAL_FILTERS, filtersReducer, toDocumentQuery } from '../utils';

export { ACTIVE_PROJECT_STORAGE_KEY };

function DocumentsWorkspace() {
  const { projectId, role, userId, roleIsProbed } = useDocumentsProject();
  const [filters, dispatch] = useReducer(filtersReducer, INITIAL_FILTERS);
  const deferredQ = useDeferredValue(filters.q);
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = searchParams.get('document');
  const [uploadOpen, setUploadOpen] = useState(false);

  const query = useMemo(
    () => toDocumentQuery({ ...filters, q: deferredQ }, userId),
    [filters, deferredQ, userId],
  );
  const fetcher = useCallback(
    (params: DocumentListParams, signal: AbortSignal) => listDocuments(projectId, params, signal),
    [projectId],
  );
  const list = usePaginatedQuery<ProjectDocument, DocumentQuery>(fetcher, {
    params: query,
    limit: PAGE_SIZE,
  });

  const openDocument = useCallback(
    (id: string) =>
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('document', id);
        return next;
      }),
    [setSearchParams],
  );
  const closeDocument = useCallback(
    () =>
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('document');
        return next;
      }),
    [setSearchParams],
  );

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Kho tài liệu</h1>
          <p className="text-xs text-slate-500">
            Quản lý tệp dùng chung của dự án và dùng làm minh chứng khi cần. Vai trò của bạn:{' '}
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
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
            >
              <PlusIcon className="h-4 w-4" /> Tải tài liệu lên
            </button>
          )}
        </RoleGate>
      </header>

      <DocumentFilters value={filters} dispatch={dispatch} />

      {list.error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {list.error}
          <button type="button" onClick={list.refetch} className="rounded-md border border-rose-300 px-2 py-1 text-xs font-medium">
            Thử lại
          </button>
        </div>
      ) : list.isLoading && list.items.length === 0 ? (
        <div className="space-y-2" aria-busy="true" aria-label="Đang tải tài liệu">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      ) : list.isEmpty ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
          Chưa có tài liệu nào khớp bộ lọc.
        </div>
      ) : (
        <div className={list.isLoading ? 'opacity-60' : undefined}>
          <DocumentList items={list.items} onOpen={openDocument} />
        </div>
      )}

      {list.meta.total > 0 && <Pager meta={list.meta} page={list.page} onChange={list.setPage} disabled={list.isLoading} />}

      {uploadOpen && (
        <DocumentUploadModal
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          onUploaded={(doc) => {
            setUploadOpen(false);
            list.refetch();
            openDocument(doc.id);
          }}
        />
      )}
      <DocumentDetailDrawer documentId={openId} onClose={closeDocument} onChanged={list.refetch} />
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
        onChange={(event) => navigate(`/projects/${event.target.value}/documents`)}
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

/** Route-level RBAC: non-members never reach the documents workspace. */
export default function DocumentsPage() {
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
    <DocumentsProjectProvider
      key={projectId}
      projectId={projectId}
      role={role}
      userId={userId}
      currentUserName={currentUserName}
      roleIsProbed={source === 'probe'}
    >
      <ProjectSwitcher projectId={projectId} />
      <DocumentsWorkspace />
    </DocumentsProjectProvider>
  );
}
