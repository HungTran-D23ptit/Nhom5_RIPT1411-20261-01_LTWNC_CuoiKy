import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import RequirementsPage from './RequirementsPage';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import ProjectPermissionGuard from 'middleware/ProjectPermissionGuard';

export default function RequirementsRoute() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { activeProjectId, setActiveProjectId, workspaceLoading } = useProject();
  const fromUrl = searchParams.get('projectId')?.trim() || '';

  useEffect(() => {
    if (fromUrl && fromUrl !== activeProjectId) {
      setActiveProjectId(fromUrl);
    }
  }, [fromUrl, activeProjectId, setActiveProjectId]);

  const selectedProjectId = fromUrl || activeProjectId || '';

  return (
    <ProjectPermissionGuard
      permissions={[
        PROJECT_PERMISSION.PROJECT_READ,
        PROJECT_PERMISSION.REQUIREMENT_MANAGE,
      ]}
    >
      <div className="flex h-full min-h-full flex-col">
        {!selectedProjectId ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <div className="max-w-md text-center space-y-3 rounded-2xl border border-dashed border-[#cbd5e1] dark:border-[#334155] p-8 bg-white dark:bg-[#131b2e]">
              <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                {workspaceLoading ? 'Đang tải danh sách dự án…' : 'Chưa có dự án nào được chọn'}
              </p>
              {!workspaceLoading && (
                <>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    Hãy chọn hoặc tạo một dự án để quản lý danh sách yêu cầu dự án.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/projects/home')}
                    className="px-4 py-2 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer"
                  >
                    Đi tới Trang chủ & Dự án
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1">
            <RequirementsPage key={selectedProjectId} projectId={selectedProjectId} />
          </div>
        )}
      </div>
    </ProjectPermissionGuard>
  );
}
