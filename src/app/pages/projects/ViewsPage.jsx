import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import ProjectPermissionGuard from 'middleware/ProjectPermissionGuard';
import { PlaneDropdown } from './components/PlaneDropdown';
import { PlaneStatusIcon } from './components/PlaneStatusIcon';
import { PlanePriorityIcon } from './components/PlanePriorityIcon';
import PlaneAvatar from './components/PlaneAvatar';
import { EMPTY_TASK_FILTERS } from 'src/features/kanban/taskList';

export default function ViewsPage() {
  const {
    views,
    createView,
    deleteView,
    columns,
    members,
    taskFilters,
    hasProjectPermission,
    isProjectClosed,
  } = useProject();
  const canManageViews =
    hasProjectPermission([
      PROJECT_PERMISSION.TASK_UPDATE,
      PROJECT_PERMISSION.PROJECT_UPDATE,
    ]) && !isProjectClosed;

  const navigate = useNavigate();
  const [searchView, setSearchView] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const [newViewName, setNewViewName] = useState('');
  const [newViewDesc, setNewViewDesc] = useState('');
  const [newViewLayout, setNewViewLayout] = useState('kanban');
  const [newViewState, setNewViewState] = useState('all');
  const [newViewPriority, setNewViewPriority] = useState('all');
  const [newViewAssignee, setNewViewAssignee] = useState('all');

  const filteredViews = views.filter(
    (v) =>
      v.name.toLowerCase().includes(searchView.toLowerCase()) ||
      (v.description && v.description.toLowerCase().includes(searchView.toLowerCase()))
  );

  const handleApplyAndOpenView = (view) => {
    const { assignee, priority, state } = view.filters ?? {};
    const status = columns.find(({ id }) => id === state)?.statusGroup;
    taskFilters.setFilters({ ...EMPTY_TASK_FILTERS,
      states: status ? [status] : [],
      assignees: assignee && assignee !== 'all' ? [assignee] : [],
      priorities: priority && priority !== 'all' ? [priority] : [],
    });
    const targetRoute =
      view.layout === 'list'
        ? '/projects/list'
        : view.layout === 'calendar'
        ? '/projects/calendar'
        : '/projects/kanban';
    navigate(targetRoute);
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!newViewName.trim()) return;
    createView({
      name: newViewName.trim(),
      description: newViewDesc.trim(),
      layout: newViewLayout,
      filters: {
        state: newViewState,
        priority: newViewPriority,
        assignee: newViewAssignee,
      },
    });
    setNewViewName('');
    setNewViewDesc('');
    setIsCreateModalOpen(false);
  };

  return (
    <ProjectPermissionGuard permissions={[PROJECT_PERMISSION.TASK_READ]}>
    <div className="h-full flex flex-col bg-[#f8fafc] dark:bg-[#0c111d] overflow-y-auto select-none p-6">
      <div className="max-w-6xl w-full mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e2e8f0] dark:border-[#1e293b]">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-[#3f76ff]/10 text-[#3f76ff] flex items-center justify-center text-sm font-bold">
                🗂
              </span>
              <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Chế độ xem tuỳ chỉnh (Views)
              </h2>
            </div>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
              Lưu trữ các tổ hợp bộ lọc, sắp xếp và nhóm công việc thường dùng để truy cập nhanh
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <input
                type="text"
                value={searchView}
                onChange={(e) => setSearchView(e.target.value)}
                placeholder="Tìm chế độ xem..."
                className="w-48 h-8 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] pl-8 pr-3 text-xs text-[#0f172a] dark:text-[#f8fafc] placeholder-[#94a3b8] focus:border-[#3f76ff] focus:outline-hidden transition-colors"
              />
              <svg
                className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#94a3b8]"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                  clipRule="evenodd"
                />
              </svg>
            </div>

            {canManageViews && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors whitespace-nowrap"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>Tạo chế độ xem</span>
              </button>
            )}
          </div>
        </div>

        {filteredViews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#cbd5e1] dark:border-[#334155] py-16 text-center text-xs text-[#94a3b8]">
            Chưa có chế độ xem nào. Nhấn &ldquo;Tạo chế độ xem&rdquo; để lưu bộ lọc thường dùng.
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredViews.map((v) => {
            const targetCol = columns.find((c) => c.id === v.filters?.state);
            const targetMember = members.find((m) => m.id === v.filters?.assignee);

            return (
              <div
                key={v.id}
                className="p-5 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] hover:border-[#cbd5e1] dark:hover:border-[#334155] shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-[#3f76ff]/10 text-[#3f76ff] flex items-center justify-center text-xs font-bold">
                        {v.layout === 'list' ? '☰' : v.layout === 'calendar' ? '📅' : '☷'}
                      </span>
                      <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] leading-tight">
                        {v.name}
                      </h3>
                    </div>

                    {canManageViews && (
                      <button
                        onClick={() => deleteView(v.id)}
                        className="text-[#94a3b8] hover:text-[#ef4444] transition-colors p-1 rounded-md"
                        title="Xoá view"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                          <path
                            fillRule="evenodd"
                            d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-2 line-clamp-2">
                    {v.description || 'Không có mô tả chi tiết'}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f1f5f9] dark:bg-[#1e293b] text-[#475569] dark:text-[#cbd5e1]">
                      Dạng: {v.layout === 'list' ? 'Danh sách' : v.layout === 'calendar' ? 'Lịch' : 'Kanban'}
                    </span>
                    {targetCol && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
                        {targetCol.title}
                      </span>
                    )}
                    {v.filters?.priority && v.filters.priority !== 'all' && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300 uppercase">
                        {v.filters.priority}
                      </span>
                    )}
                    {targetMember && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300">
                        {targetMember.name}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-[#f1f5f9] dark:border-[#1e293b] flex items-center justify-between">
                  <span className="text-[10px] text-[#94a3b8]">Đã lưu trữ</span>
                  <button
                    onClick={() => handleApplyAndOpenView(v)}
                    className="px-3 py-1.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <span>Mở xem</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs select-none">
            <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-4 border-b border-[#e2e8f0] dark:border-[#1e293b]">
                <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  Tạo chế độ xem mới (New View)
                </h3>
                <button
                  onClick={() => setIsCreateModalOpen(false)}
                  className="text-[#64748b] hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-4 pt-4">
                <div>
                  <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                    Tên chế độ xem <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newViewName}
                    onChange={(e) => setNewViewName(e.target.value)}
                    placeholder="VD: Việc cần làm gấp trong tuần"
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                    Mô tả mục đích
                  </label>
                  <textarea
                    value={newViewDesc}
                    onChange={(e) => setNewViewDesc(e.target.value)}
                    placeholder="Mô tả tiêu chí bộ lọc của chế độ xem này..."
                    className="w-full h-20 p-2.5 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                      Bố cục hiển thị
                    </label>
                    <PlaneDropdown
                      value={newViewLayout}
                      onChange={setNewViewLayout}
                      variant="select"
                      showSearch={false}
                      dropdownWidth="w-full"
                      options={[
                        { value: 'kanban', label: 'Bảng Kanban', badge: 'BOARD' },
                        { value: 'list', label: 'Dạng danh sách (List)', badge: 'LIST' },
                        { value: 'calendar', label: 'Lịch tiến độ (Calendar)', badge: 'CAL' },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                      Trạng thái lọc
                    </label>
                    <PlaneDropdown
                      value={newViewState}
                      onChange={setNewViewState}
                      variant="select"
                      searchPlaceholder="Tìm trạng thái..."
                      dropdownWidth="w-full min-w-[200px]"
                      options={[
                        { value: 'all', label: 'Tất cả trạng thái' },
                        ...columns.map((col) => ({
                          value: col.id,
                          label: col.title,
                          icon: <PlaneStatusIcon columnId={col.id} stateGroup={col.statusGroup} />,
                        })),
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                      Mức ưu tiên
                    </label>
                    <PlaneDropdown
                      value={newViewPriority}
                      onChange={setNewViewPriority}
                      variant="select"
                      showSearch={false}
                      dropdownWidth="w-full"
                      options={[
                        { value: 'all', label: 'Tất cả ưu tiên' },
                        { value: 'urgent', label: 'Urgent (Khẩn cấp)', icon: <PlanePriorityIcon priority="urgent" /> },
                        { value: 'high', label: 'High (Ưu tiên cao)', icon: <PlanePriorityIcon priority="high" /> },
                        { value: 'medium', label: 'Medium (Trung bình)', icon: <PlanePriorityIcon priority="medium" /> },
                        { value: 'low', label: 'Low (Thấp)', icon: <PlanePriorityIcon priority="low" /> },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                      Người thực hiện
                    </label>
                    <PlaneDropdown
                      value={newViewAssignee}
                      onChange={setNewViewAssignee}
                      variant="select"
                      searchPlaceholder="Tìm thành viên..."
                      dropdownWidth="w-full min-w-[200px]"
                      options={[
                        { value: 'all', label: 'Tất cả thành viên' },
                        ...members.map((m) => ({
                          value: m.id,
                          label: m.name,
                          sublabel: m.email || m.role,
                          icon: <PlaneAvatar user={m} size="w-5 h-5" />,
                        })),
                      ]}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b]">
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer"
                  >
                    Huỷ
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    Tạo chế độ xem
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
    </ProjectPermissionGuard>
  );
}

