import { useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { ACTIVE_PROJECT_STORAGE_KEY } from 'src/features/evidence/constants';
import { fetchMyProjects } from 'src/features/shared/api/projects';
import { getErrorMessage, isAbortError } from 'src/features/shared/types/api';

type State = { status: 'loading' } | { status: 'ready'; projectId: string | null } | { status: 'error'; message: string };

/** `/projects/activity` → last active project, else first project the user belongs to. */
export default function ActivityProjectRedirect() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const preferred = localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY);
    fetchMyProjects(controller.signal)
      .then((mine) => {
        const projectId =
          (preferred && mine.projectIds.includes(preferred) ? preferred : null) ?? mine.projectIds[0] ?? null;
        if (projectId) localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, projectId);
        setState({ status: 'ready', projectId });
      })
      .catch((error: unknown) => {
        if (!isAbortError(error)) setState({ status: 'error', message: getErrorMessage(error) });
      });
    return () => controller.abort();
  }, []);

  if (state.status === 'loading') return <p className="p-6 text-sm text-slate-400">Đang tải danh sách dự án…</p>;
  if (state.status === 'error') {
    return (
      <p role="alert" className="p-6 text-sm text-rose-600">
        {state.message}
      </p>
    );
  }
  if (!state.projectId) {
    return (
      <div className="p-6 text-sm text-slate-500">
        Bạn chưa tham gia dự án nào nên chưa có nhật ký để hiển thị.
      </div>
    );
  }
  return <Navigate to={`/projects/${state.projectId}/activity`} replace />;
}
