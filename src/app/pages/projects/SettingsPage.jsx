import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { useProject } from './context/ProjectContext';
import { useAuthContext } from 'app/contexts/auth/context';
import { hasPermission } from 'utils/helper';
import { PERMISSION } from 'utils/constains';
import {
  closeProjectApi,
  getProjectsApi,
  reopenProjectApi,
  updateProjectApi,
} from 'api/workspace.api';
import ProjectPolicySettings from './components/ProjectPolicySettings';
import ProjectMembersInvitations from './components/ProjectMembersInvitations';
import ProjectRolePermissionSettings from './components/ProjectRolePermissionSettings';
import RolePermissionSettings from './components/RolePermissionSettings';
import { PlaneDropdown } from './components/PlaneDropdown';

export default function SettingsPage() {
  const navigate = useNavigate();
  const {
    projectMeta,
    updateProjectMeta,
    features,
    toggleFeature,
    columns,
    addColumn,
    deleteColumn,
    labels,
    createLabel,
    deleteLabel,
    setActiveProjectId,
    refreshWorkspaceData,
  } = useProject();

  const { user: authUser } = useAuthContext();
  const canListRole = hasPermission(authUser, [PERMISSION.LIST_ROLE]);

  const [activeTab, setActiveTab] = useState('general');
  const [backendProjects, setBackendProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(
    localStorage.getItem('activeBackendProjectId') || '',
  );
  const [savingGeneral, setSavingGeneral] = useState(false);

  const activeBackendProject = backendProjects.find(
    (p) => p._id === selectedProjectId,
  );

  const [projectName, setProjectName] = useState(projectMeta.name);
  const [projectIdentifier, setProjectIdentifier] = useState(projectMeta.identifier);
  const [projectDesc, setProjectDesc] = useState(projectMeta.description);

  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#3b82f6');

  const [newColTitle, setNewColTitle] = useState('');
  const [newColColor, setNewColColor] = useState('blue');
  const [newColWip, setNewColWip] = useState(10);

  const loadBackendProjects = useCallback(async () => {
    try {
      const res = await getProjectsApi({}, { skipToast: true });
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setBackendProjects(list);
      if (list.length > 0) {
        setSelectedProjectId((prev) => {
          const valid = list.some((p) => p._id === prev) ? prev : list[0]._id;
          localStorage.setItem('activeBackendProjectId', valid);
          return valid;
        });
      }
    } catch {
      setBackendProjects([]);
    }
  }, []);

  useEffect(() => {
    loadBackendProjects();
  }, [loadBackendProjects]);

  useEffect(() => {
    if (activeBackendProject) {
      setProjectName(activeBackendProject.name || '');
      setProjectIdentifier(activeBackendProject.identifier || '');
      setProjectDesc(activeBackendProject.description || '');
    }
  }, [activeBackendProject]);

  const handleSelectProject = (pid) => {
    setSelectedProjectId(pid);
    setActiveProjectId(pid);
  };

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

  const handleToggleProjectStatus = async () => {
    if (!selectedProjectId || !activeBackendProject) return;
    if (activeBackendProject.status === 'CLOSED') {
      await reopenProjectApi(selectedProjectId);
    } else {
      if (!window.confirm('Đóng dự án sang chế độ chỉ đọc (CLOSED)?')) return;
      await closeProjectApi(selectedProjectId);
    }
    await loadBackendProjects();
  };

  const handleToggleFeature = async (key) => {
    toggleFeature(key);
    if (!selectedProjectId) return;
    const mapping = {
      cycles: 'enableCycles',
      modules: 'enableModules',
      views: 'enableViews',
      pages: 'enablePages',
      analytics: 'enableAnalytics',
    };
    const settingKey = mapping[key];
    if (!settingKey) return;
    try {
      await updateProjectApi(selectedProjectId, {
        settings: {
          [settingKey]: !features[key],
        },
      });
    } catch {
      return;
    }
  };

  const handleAddLabel = (e) => {
    e.preventDefault();
    if (!newLabelName.trim()) return;
    createLabel({ name: newLabelName.trim(), color: newLabelColor });
    setNewLabelName('');
  };

  const handleAddColumn = (e) => {
    e.preventDefault();
    if (!newColTitle.trim()) return;
    addColumn(newColTitle.trim(), newColColor, Number(newColWip) || 10);
    setNewColTitle('');
  };

  return (
    <div className="h-full flex flex-col bg-[#f8fafc] dark:bg-[#0c111d] overflow-y-auto select-none p-6">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        <div className="pb-4 border-b border-[#e2e8f0] dark:border-[#1e293b]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Cài đặt dự án (Project Settings)
              </h2>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                Tuỳ chỉnh thông tin chung, chính sách minh chứng, thành viên, lời mời và phân quyền RBAC theo dự án
              </p>
            </div>

            <div className="flex items-center gap-2">
              <PlaneDropdown
                value={selectedProjectId}
                onChange={handleSelectProject}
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
                  sublabel: p.status === 'CLOSED' ? 'Chỉ đọc (CLOSED)' : 'Đang hoạt động',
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
            {[
              { id: 'general', label: 'Chung (General)', icon: '⚙' },
              { id: 'features', label: 'Tính năng (Features)', icon: '✨' },
              { id: 'policies', label: 'Chính sách & Minh chứng', icon: '📋' },
              { id: 'members', label: 'Thành viên & Lời mời', icon: '👥' },
              { id: 'project-roles', label: 'Vai trò dự án (RBAC)', icon: '🔑' },
              ...(canListRole ? [{ id: 'roles', label: 'Vai trò hệ thống', icon: '🛡' }] : []),
              { id: 'states', label: 'Trạng thái (States)', icon: '🔄' },
              { id: 'labels', label: 'Nhãn dán (Labels)', icon: '🏷' },
            ].map((tab) => (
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
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                    Mã định danh (Identifier)
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(activeBackendProject)}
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
                  value={projectDesc}
                  onChange={(e) => setProjectDesc(e.target.value)}
                  className="w-full h-24 p-3 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden resize-none leading-relaxed"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingGeneral}
                  className="px-4 py-2 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] disabled:opacity-50 text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
                >
                  {savingGeneral ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </div>

            {activeBackendProject && (
              <div className="p-6 rounded-xl border border-amber-300/60 bg-amber-50/50 dark:bg-amber-950/20 space-y-3">
                <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300">
                  Trạng thái đóng / mở dự án
                </h3>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                  Khi đóng dự án (CLOSED), mọi thành viên chỉ có thể xem dữ liệu và không thể chỉnh sửa công việc, chính sách hay vai trò cho đến khi được mở lại.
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
                    ? 'Mở lại dự án (Reopen)'
                    : 'Đóng dự án sang chế độ chỉ đọc (Close)'}
                </button>
              </div>
            )}
          </form>
        )}

        {activeTab === 'features' && (
          <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Bật / tắt các phân hệ tính năng (Feature Toggles)
            </h3>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
              Cấu hình được lưu đồng bộ lên cài đặt của dự án
            </p>

            <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b] pt-2">
              {[
                { key: 'cycles', title: 'Chu kỳ (Cycles)', desc: 'Quản lý tiến độ theo sprint linh hoạt.', icon: '⏱' },
                { key: 'modules', title: 'Phân hệ (Modules)', desc: 'Gom nhóm tính năng lớn thành từng Module.', icon: '❖' },
                { key: 'views', title: 'Chế độ xem (Views)', desc: 'Lưu trữ bộ lọc tuỳ chỉnh yêu thích.', icon: '🗂' },
                { key: 'pages', title: 'Tài liệu (Pages)', desc: 'Soạn thảo tài liệu kỹ thuật và wiki.', icon: '📄' },
                { key: 'analytics', title: 'Báo cáo & Phân tích (Analytics)', desc: 'Theo dõi biểu đồ tiến độ và hiệu suất nhóm.', icon: '📊' },
              ].map((feat) => (
                <div key={feat.key} className="py-4 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="text-xl shrink-0 select-none">{feat.icon}</span>
                    <div>
                      <h4 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                        {feat.title}
                      </h4>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                        {feat.desc}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleFeature(feat.key)}
                    className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                      features[feat.key] ? 'bg-[#3f76ff]' : 'bg-[#cbd5e1] dark:bg-[#334155]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        features[feat.key] ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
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

        {activeTab === 'roles' && <RolePermissionSettings />}

        {activeTab === 'states' && (
          <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Luồng trạng thái công việc (Issue States & Workflow)
            </h3>
            <form onSubmit={handleAddColumn} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                required
                value={newColTitle}
                onChange={(e) => setNewColTitle(e.target.value)}
                placeholder="Tên trạng thái mới..."
                className="flex-1 h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc]"
              />
              <PlaneDropdown
                value={newColColor}
                onChange={setNewColColor}
                variant="select"
                showSearch={false}
                className="w-36"
                dropdownWidth="w-44"
                triggerClassName="h-9 py-1.5 rounded-lg"
                options={[
                  { value: 'slate', label: 'Xám (Slate)', icon: <span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> },
                  { value: 'amber', label: 'Vàng (Amber)', icon: <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> },
                  { value: 'blue', label: 'Xanh dương', icon: <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> },
                  { value: 'purple', label: 'Tím (Purple)', icon: <span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> },
                  { value: 'emerald', label: 'Xanh lục', icon: <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> },
                ]}
              />
              <input
                type="number"
                min={1}
                max={100}
                value={newColWip}
                onChange={(e) => setNewColWip(e.target.value)}
                className="w-20 h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-2 text-xs"
              />
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                + Thêm cột
              </button>
            </form>

            <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b] pt-2">
              {columns.map((col) => (
                <div key={col.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full bg-[#3f76ff]" />
                    <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                      {col.title}
                    </span>
                    <span className="text-[10px] text-[#94a3b8] font-mono">
                      (WIP Limit: {col.wipLimit})
                    </span>
                  </div>
                  {columns.length > 2 && (
                    <button
                      onClick={() => deleteColumn(col.id)}
                      className="text-xs text-[#ef4444] hover:underline cursor-pointer"
                    >
                      Xoá cột
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'labels' && (
          <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Quản lý nhãn dán (Labels / Tags)
            </h3>
            <form onSubmit={handleAddLabel} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                required
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                placeholder="Tên nhãn dán mới..."
                className="flex-1 h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs"
              />
              <input
                type="color"
                value={newLabelColor}
                onChange={(e) => setNewLabelColor(e.target.value)}
                className="w-10 h-9 p-0.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] cursor-pointer"
              />
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                + Tạo nhãn
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-3">
              {labels.map((lbl) => (
                <div
                  key={lbl.id}
                  className="group px-3 py-1 rounded-full border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] flex items-center gap-2 text-xs font-medium shadow-2xs"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: lbl.color }}
                  />
                  <span>{lbl.name}</span>
                  <button
                    onClick={() => deleteLabel(lbl.id)}
                    className="opacity-0 group-hover:opacity-100 text-[#94a3b8] hover:text-[#ef4444] transition-opacity cursor-pointer text-xs"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
