import { Link } from 'react-router';
import { ShieldExclamationIcon, ArrowLeftIcon } from '@heroicons/react/24/outline';
import { useProject } from 'app/pages/projects/context/ProjectContext';

export default function ProjectPermissionGuard({
  permissions = [],
  mode = 'any',
  allowIf = false,
  children,
}) {
  const {
    activeProjectId,
    workspaceLoading,
    projectPermissionsLoading,
    hasProjectPermission,
  } = useProject();

  if (allowIf) {
    return children;
  }

  if (workspaceLoading || (activeProjectId && projectPermissionsLoading)) {
    return (
      <div className="h-full w-full flex items-center justify-center p-6 bg-[#f8fafc] dark:bg-[#0c111d]">
        <div className="h-6 w-6 rounded-full border-2 border-[#3f76ff] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!activeProjectId) {
    return children;
  }

  if (
    !permissions ||
    permissions.length === 0 ||
    (typeof hasProjectPermission === 'function'
      ? hasProjectPermission(permissions, mode)
      : true)
  ) {
    return children;
  }

  return (
    <div className="h-full w-full flex items-center justify-center p-6 bg-[#f8fafc] dark:bg-[#0c111d] select-none">
      <div className="max-w-md w-full rounded-2xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
          <ShieldExclamationIcon className="h-8 w-8 stroke-[1.8]" />
        </div>
        <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 mb-3">
          403 · Không có quyền truy cập
        </div>
        <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
          Bạn không có quyền xem trang này
        </h2>
        <p className="mt-2 text-xs text-[#64748b] dark:text-[#94a3b8] leading-relaxed">
          Vai trò của bạn trong dự án hiện tại chưa được cấp quyền truy cập phân hệ này. Vui lòng liên hệ chủ dự án để được cấp quyền phù hợp.
        </p>
        <div className="mt-6">
          <Link
            to="/projects/home"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#3f76ff] text-white text-xs font-semibold hover:bg-[#3465e0] transition-colors shadow-xs"
          >
            <ArrowLeftIcon className="h-4 w-4 stroke-2" />
            <span>Quay lại trang chủ dự án</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

