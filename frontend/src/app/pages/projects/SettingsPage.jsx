import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useProject } from './context/ProjectContext';
import {
  PROJECT_PERMISSION,
  PROJECT_SETTINGS_ANY_PERMISSIONS,
} from 'constants/projectPermissions';
import ProjectPermissionGuard from 'middleware/ProjectPermissionGuard';
import {
  closeProjectApi,
  getProjectsApi,
  reopenProjectApi,
  updateProjectApi,
} from 'api/workspace.api';
import ProjectPolicySettings from './components/ProjectPolicySettings';
import ProjectMembersInvitations from './components/ProjectMembersInvitations';
import ProjectRolePermissionSettings from './components/ProjectRolePermissionSettings';
import { PlaneDropdown } from './components/PlaneDropdown';
import { ProjectLabelsPanel } from 'src/features/work-task/ProjectLabelsPanel';
import { ProjectStatesPanel } from 'src/features/kanban/components/ProjectStatesPanel';
import { PlaneConfirmModal } from './components/PlaneConfirmModal';

export default function SettingsPage() {
  const navigate = useNavigate();
  const project = useProject();
  const {
    projectMeta,
    updateProjectMeta,
    activeProjectId: selectedProjectId,
    setActiveProjectId,
    refreshWorkspaceData,
    hasProjectPermission,
    isProjectClosed,
  } = project;

  const canUpdateProject =
    hasProjectPermission(PROJECT_PERMISSION.PROJECT_UPDATE) && !isProjectClosed;
  const canCloseProject = hasProjectPermission(PROJECT_PERMISSION.PROJECT_CLOSE);

  const visibleTabs = useMemo(() => {
    const list = [];
    if (
      hasProjectPermission([
        PROJECT_PERMISSION.PROJECT_READ,
        PROJECT_PERMISSION.PROJECT_UPDATE,
        PROJECT_PERMISSION.PROJECT_CLOSE,
      ])
    ) {
      list.push({ id: 'general', label: 'Chung', icon: '⚙' });
    }
    if (
      hasProjectPermission([
        PROJECT_PERMISSION.PROJECT_READ,
        PROJECT_PERMISSION.PROJECT_POLICY_MANAGE,
      ])
    ) {
      list.push({ id: 'policies', label: 'Chính sách & Minh chứng', icon: '📋' });
    }
    if (
      hasProjectPermission([
        PROJECT_PERMISSION.MEMBER_LIST,
        PROJECT_PERMISSION.MEMBER_INVITE,
        PROJECT_PERMISSION.MEMBER_ROLE_ASSIGN,
        PROJECT_PERMISSION.MEMBER_REMOVE,
      ])
    ) {
      list.push({ id: 'members', label: 'Thành viên & Lời mời', icon: '👥' });
    }
    if (
      hasProjectPermission([
        PROJECT_PERMISSION.PROJECT_ROLE_MANAGE,
        PROJECT_PERMISSION.MEMBER_LIST,
      ])
    ) {
      list.push({ id: 'project-roles', label: 'Vai trò dự án', icon: '🔑' });
    }
    if (
      hasProjectPermission([
        PROJECT_PERMISSION.KANBAN_MANAGE,
        PROJECT_PERMISSION.TASK_READ,
      ])
    ) {
      list.push({ id: 'states', label: 'Trạng thái', icon: '🔄' });
    }
    if (
      hasProjectPermission([
        PROJECT_PERMISSION.LABEL_MANAGE,
        PROJECT_PERMISSION.TASK_READ,
      ])
    ) {
      list.push({ id: 'labels', label: 'Nhãn dán', icon: '🏷' });
    }
    return list;
  }, [hasProjectPermission]);

  const [activeTab, setActiveTab] = useState('general');

  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.some((t) => t.id === activeTab)) {
      setActiveTab(visibleTabs[0].id);
    }
  }, [visibleTabs, activeTab]);
  const [backendProjects, setBackendProjects] = useState([]);
  const [savingGeneral, setSavingGeneral] = useState(false);

  const activeBackendProject = backendProjects.find(
    (p) => p._id === selectedProjectId,
  );

  const [projectName, setProjectName] = useState(projectMeta.name);
  const [projectIdentifier, setProjectIdentifier] = useState(projectMeta.identifier);
  const [projectDesc, setProjectDesc] = useState(projectMeta.description);

  const loadBackendProjects = useCallback(async () => {
    try {
      const res = await getProjectsApi({}, { skipToast: true });
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setBackendProjects(list);
    } catch {
      setBackendProjects([]);
    }
  }, []);

  useEffect(() => {
    loadBackendProjects();
  }, [loadBackendProjects]);

  useEffect(() => {
    if (!selectedProjectId && backendProjects.length > 0) setActiveProjectId(backendProjects[0]._id);
  }, [backendProjects, selectedProjectId, setActiveProjectId]);

  useEffect(() => {
    if (activeBackendProject) {
      setProjectName(activeBackendProject.name || '');
      setProjectIdentifier(activeBackendProject.identifier || '');
      setProjectDesc(activeBackendProject.description || '');
    }
  }, [activeBackendProject]);

  const handleSaveGeneral = async (e) => {
    e.preventDefault();
    updateProjectMeta({
      name: projectName,
      identifier: projectIdentifier,
      description: projectDesc,
    });
    if (!selectedProjectId) return;
    setSavingGeneral(true);
    try {
      await updateProjectApi(selectedProjectId, {
        name: projectName.trim(),
        description: projectDesc.trim(),
      });
      await loadBackendProjects();
      await refreshWorkspaceData();
    } finally {
      setSavingGeneral(false);
    }
  };

  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [closingProject, setClosingProject] = useState(false);

  const handleToggleProjectStatus = async () => {
    if (!selectedProjectId || !activeBackendProject) return;
    if (activeBackendProject.status === 'CLOSED') {
      await reopenProjectApi(selectedProjectId);
      await loadBackendProjects();
    } else {
      setConfirmCloseOpen(true);
    }
  };

  const handleConfirmCloseProject = async () => {
    if (!selectedProjectId) return;
    setClosingProject(true);
    try {
      await closeProjectApi(selectedProjectId);
      await loadBackendProjects();
      setConfirmCloseOpen(false);
    } finally {
      setClosingProject(false);
    }
  };

  return (
    <ProjectPermissionGuard permissions={PROJECT_SETTINGS_ANY_PERMISSIONS}>
      <div className="h-full flex flex-col bg-[#f8fafc] dark:bg-[#0c111d] overflow-y-auto select-none p-6">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        <div className="pb-4 border-b border-[#e2e8f0] dark:border-[#1e293b]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Cài đặt dự án
              </h2>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                Tuỳ chỉnh thông tin chung, chính sách minh chứng, thành viên, lời mời và phân quyền RBAC theo dự án
              </p>
            </div>

            <div className="flex items-center gap-2">
              <PlaneDropdown
                value={selectedProjectId}
                onChange={setActiveProjectId}
                variant="select"
                placeholder="Chưa có dự án trên máy chủ"
                searchPlaceholder="Tìm dự án..."
                className="min-w-[230px]"
                dropdownWidth="w-72"
                align="right"
                triggerClassName="h-9 py-1.5 rounded-lg"
                disabled={backendProjects.length === 0}
                options={backendProjects.map((p) => ({
                  value: p._id,
                  label: p.name,
                  badge: p.identifier,
                  sublabel: p.status === 'CLOSED' ? 'Chỉ đọc' : 'Đang hoạt động',
                }))}
              />
              <button
                type="button"
                onClick={() => navigate('/projects/home')}
                className="h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] hover:bg-[#f1f5f9] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Trang chủ dự án
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 mt-4 overflow-x-auto pb-1">
            {visibleTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#3f76ff] text-white shadow-xs'
                    : 'text-[#64748b] dark:text-[#94a3b8] hover:bg-[#e2e8f0] dark:hover:bg-[#1e293b] hover:text-[#0f172a] dark:hover:text-white'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'general' && (
          <form onSubmit={handleSaveGeneral} className="space-y-6">
            <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  Thông tin cơ bản
                </h3>
                {activeBackendProject && (
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      activeBackendProject.status === 'CLOSED'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                    }`}
                  >
                    {activeBackendProject.status === 'CLOSED'
                      ? 'ĐANG ĐÓNG (CHỈ ĐỌC)'
                      : 'ĐANG HOẠT ĐỘNG'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                    Tên dự án
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!canUpdateProject}
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                    Mã định danh
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(activeBackendProject) || !canUpdateProject}
                    value={projectIdentifier}
                    onChange={(e) => setProjectIdentifier(e.target.value.toUpperCase())}
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs font-mono font-bold text-[#3f76ff] disabled:opacity-60 uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                  Mô tả dự án
                </label>
                <textarea
                  disabled={!canUpdateProject}
                  value={projectDesc}
                  onChange={(e) => setProjectDesc(e.target.value)}
                  className="w-full h-24 p-3 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden resize-none leading-relaxed disabled:opacity-60"
                />
              </div>

              {canUpdateProject && (
                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingGeneral}
                    className="px-4 py-2 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] disabled:opacity-50 text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
                  >
                    {savingGeneral ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </button>
                </div>
              )}
            </div>

            {activeBackendProject && canCloseProject && (
              <div className="p-6 rounded-xl border border-amber-300/60 bg-amber-50/50 dark:bg-amber-950/20 space-y-3">
                <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300">
                  Trạng thái đóng / mở dự án
                </h3>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                  Khi đóng dự án, mọi thành viên chỉ có thể xem dữ liệu và không thể chỉnh sửa công việc, chính sách hay vai trò cho đến khi được mở lại.
                </p>
                <button
                  type="button"
                  onClick={handleToggleProjectStatus}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer shadow-xs ${
                    activeBackendProject.status === 'CLOSED'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-amber-600 hover:bg-amber-700 text-white'
                  }`}
                >
                  {activeBackendProject.status === 'CLOSED'
                    ? 'Mở lại dự án'
                    : 'Đóng dự án sang chế độ chỉ đọc'}
                </button>
              </div>
            )}
          </form>
        )}

        {activeTab === 'policies' && (
          <ProjectPolicySettings projectId={selectedProjectId} />
        )}

        {activeTab === 'members' && (
          <ProjectMembersInvitations
            projectId={selectedProjectId}
            onLeftProject={loadBackendProjects}
          />
        )}

        {activeTab === 'project-roles' && (
          <ProjectRolePermissionSettings externalProjectId={selectedProjectId} />
        )}

        {activeTab === 'states' && (
          <ProjectStatesPanel
            key={`${project.currentUser.id}:${selectedProjectId}`}
            project={project}
            onOpenKanban={() => navigate('/projects/kanban')}
          />
        )}

        {activeTab === 'labels' && (
          <ProjectLabelsPanel key={`${project.currentUser.id}:${selectedProjectId}`} project={project} />
        )}
      </div>

      <PlaneConfirmModal
        open={confirmCloseOpen}
        title="Đóng dự án"
        description="Đóng dự án sang chế độ chỉ đọc? Các thành viên sẽ không thể tạo hoặc chỉnh sửa công việc cho đến khi dự án được mở lại."
        confirmText="Đóng dự án"
        tone="warning"
        loading={closingProject}
        onConfirm={handleConfirmCloseProject}
        onClose={() => setConfirmCloseOpen(false)}
      />
    </div>
    </ProjectPermissionGuard>
  );
}
