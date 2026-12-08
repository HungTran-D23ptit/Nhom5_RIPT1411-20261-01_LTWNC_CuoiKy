import { useState } from 'react';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import ProjectPermissionGuard from 'middleware/ProjectPermissionGuard';
import { SegmentedProgress } from './components/SegmentedProgress';
import PlaneAvatar from './components/PlaneAvatar';
import { PlaneDropdown } from './components/PlaneDropdown';
import { PlaneDatePicker } from './components/PlaneDatePicker';

export default function ModulesPage() {
  const {
    modules,
    setModules,
    members,
    issues,
    hasProjectPermission,
    isProjectClosed,
  } = useProject();
  const canManageModules =
    hasProjectPermission([
      PROJECT_PERMISSION.PROJECT_UPDATE,
      PROJECT_PERMISSION.TASK_CREATE,
    ]) && !isProjectClosed;
  const [isNewModuleOpen, setIsNewModuleOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newLeadId, setNewLeadId] = useState(members[0]?.id || '');
  const [newStart, setNewStart] = useState('');
  const [newTarget, setNewTarget] = useState('');

  const handleCreateModule = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const newMod = {
      id: `mod-${Date.now()}`,
      title: newTitle.trim(),
      leadId: newLeadId || members[0]?.id,
      status: 'in_progress',
      startDate: newStart || new Date().toISOString().split('T')[0],
      targetDate: newTarget || new Date(Date.now() + 86400000 * 30).toISOString().split('T')[0],
    };
    setModules((prev) => [...prev, newMod]);
    setNewTitle('');
    setIsNewModuleOpen(false);
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#10b981]/15 text-[#10b981]">Hoàn thành</span>;
      case 'in_progress':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#3f76ff]/15 text-[#3f76ff]">Đang thực hiện</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#64748b]/15 text-[#64748b] dark:text-[#94a3b8]">Đã lập kế hoạch</span>;
    }
  };

  return (
    <ProjectPermissionGuard
      permissions={[PROJECT_PERMISSION.TASK_READ, PROJECT_PERMISSION.PROJECT_READ]}
    >
    <div className="h-full w-full overflow-auto p-4 lg:p-6 bg-[#f8fafc] dark:bg-[#0c111d] select-none">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#10b981] text-white flex items-center justify-center text-xs font-bold shrink-0">
              ❖
            </span>
            <h2 className="text-lg font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Phân hệ tính năng (Modules / Epics)
            </h2>
          </div>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
            Gom nhóm các thẻ công việc theo từng phân hệ chức năng lớn và theo dõi tiến độ tổng thể
          </p>
        </div>

        {canManageModules && (
          <button
            onClick={() => setIsNewModuleOpen(true)}
            className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors shrink-0"
          >
            <span>+ Phân hệ mới</span>
          </button>
        )}
      </div>

      {canManageModules && isNewModuleOpen && (
        <form
          onSubmit={handleCreateModule}
          className="mb-6 p-4 rounded-xl border border-[#3f76ff]/30 bg-white dark:bg-[#131b2e] shadow-md space-y-3"
        >
          <div className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
            Tạo phân hệ chức năng mới
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tên phân hệ (VD: Quản trị người dùng & Phân quyền...)"
              className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
              required
            />
            <PlaneDropdown
              value={newLeadId}
              onChange={setNewLeadId}
              variant="select"
              placeholder="Chọn trưởng phân hệ..."
              searchPlaceholder="Tìm thành viên..."
              dropdownWidth="w-full min-w-[220px]"
              triggerClassName="h-8 py-1 rounded-lg"
              options={members.map((m) => ({
                value: m.id,
                label: `Trưởng phân hệ: ${m.name}`,
                sublabel: m.email || m.role,
                icon: <PlaneAvatar user={m} size="w-5 h-5" />,
              }))}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mb-1">Ngày bắt đầu</label>
              <PlaneDatePicker
                ariaLabel="Ngày bắt đầu"
                value={newStart}
                onChange={setNewStart}
                className="w-full"
                triggerClassName="h-8 py-1.5 rounded-lg"
              />
            </div>
            <div>
              <label className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mb-1">Hạn mục tiêu</label>
              <PlaneDatePicker
                ariaLabel="Hạn mục tiêu"
                value={newTarget}
                onChange={setNewTarget}
                align="right"
                className="w-full"
                triggerClassName="h-8 py-1.5 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsNewModuleOpen(false)}
              className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs text-[#64748b] dark:text-[#94a3b8] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#3f76ff] text-white text-xs font-semibold cursor-pointer hover:bg-[#2b64f3]"
            >
              Tạo phân hệ
            </button>
          </div>
        </form>
      )}

      {modules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#cbd5e1] dark:border-[#334155] py-16 text-center text-xs text-[#94a3b8]">
          Chưa có phân hệ nào. Nhấn &ldquo;+ Phân hệ mới&rdquo; để bắt đầu.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {modules.map((mod) => {
            const lead = members.find((m) => m.id === mod.leadId);
            const moduleIssues = issues.filter((i) => i.moduleId === mod.id);
            const assignedCount = moduleIssues.length;
            const completedCount = moduleIssues.filter(
              (i) => i.status === 'DONE' || String(i.columnId || '').toLowerCase().includes('done')
            ).length;
            const percent =
              assignedCount > 0
                ? Math.round((completedCount / assignedCount) * 100)
                : mod.status === 'completed'
                  ? 100
                  : 0;

            return (
              <div
                key={mod.id}
                className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    {getStatusBadge(mod.status)}
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      {mod.startDate} đến {mod.targetDate}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    {mod.title}
                  </h3>

                  <div className="mt-3 flex items-center gap-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
                    <span>Trưởng phân hệ:</span>
                    {lead ? (
                      <div className="flex items-center gap-1.5 text-[#0f172a] dark:text-[#f8fafc] font-medium">
                        <PlaneAvatar user={lead} size="w-5 h-5" />
                        <span>{lead.name}</span>
                      </div>
                    ) : (
                      <span>Chưa gán</span>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b]">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[#64748b] dark:text-[#94a3b8]">Tiến độ ({assignedCount} thẻ)</span>
                    <span className="font-bold text-[#0f172a] dark:text-[#f8fafc]">{percent}%</span>
                  </div>
                  <SegmentedProgress
                    size="sm"
                    data={[
                      { id: 'done', name: 'Đã hoàn thành', value: completedCount, color: '#16A34A' },
                      { id: 'remaining', name: 'Còn lại', value: Math.max(assignedCount - completedCount, 0), color: '#3A3A3A' },
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
    </ProjectPermissionGuard>
  );
}

