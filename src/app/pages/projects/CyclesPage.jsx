import { useState } from 'react';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import ProjectPermissionGuard from 'middleware/ProjectPermissionGuard';
import { PlaneStatusIcon } from './components/PlaneStatusIcon';
import { PlanePriorityIcon } from './components/PlanePriorityIcon';
import { SegmentedProgress } from './components/SegmentedProgress';
import { PlaneDatePicker } from './components/PlaneDatePicker';
import PlaneAvatar from './components/PlaneAvatar';

export default function CyclesPage() {
  const {
    cycles,
    setCycles,
    issues,
    members,
    setActiveModalIssue,
    setIsCreateModalOpen,
    hasProjectPermission,
    isProjectClosed,
  } = useProject();
  const canCreateTask =
    hasProjectPermission(PROJECT_PERMISSION.TASK_CREATE) && !isProjectClosed;
  const canManageCycles =
    hasProjectPermission([
      PROJECT_PERMISSION.PROJECT_UPDATE,
      PROJECT_PERMISSION.TASK_CREATE,
    ]) && !isProjectClosed;
  const [activeCycleTab, setActiveCycleTab] = useState('active');
  const [isNewCycleOpen, setIsNewCycleOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');

  const activeCycles = cycles.filter((c) => c.status === 'active');
  const upcomingCycles = cycles.filter((c) => c.status === 'upcoming' || c.status === 'planned');

  const handleCreateCycle = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const newCycle = {
      id: `cyc-${Date.now()}`,
      title: newTitle.trim(),
      description: newDesc.trim() || 'Chu kỳ phát triển mới',
      startDate: newStart || new Date().toISOString().split('T')[0],
      endDate: newEnd || new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0],
      status: 'upcoming',
    };
    setCycles((prev) => [...prev, newCycle]);
    setNewTitle('');
    setNewDesc('');
    setNewStart('');
    setNewEnd('');
    setIsNewCycleOpen(false);
  };

  const isDone = (i) =>
    i.status === 'DONE' || String(i.columnId || '').toLowerCase().includes('done');
  const isStarted = (i) =>
    i.status === 'IN_PROGRESS' ||
    i.status === 'REVIEW' ||
    String(i.columnId || '').toLowerCase().includes('progress') ||
    String(i.columnId || '').toLowerCase().includes('review');
  const isUnstarted = (i) =>
    i.status === 'TODO' || String(i.columnId || '').toLowerCase().includes('todo');

  const completedIssuesCount = issues.filter(isDone).length;
  const inProgressCount = issues.filter(isStarted).length;
  const unstartedCount = issues.filter(isUnstarted).length;
  const backlogCount = Math.max(0, issues.length - completedIssuesCount - inProgressCount - unstartedCount);
  const totalIssuesCount = issues.length;
  const progressPercent = totalIssuesCount > 0 ? Math.round((completedIssuesCount / totalIssuesCount) * 100) : 0;

  const cycleProgressSegments = [
    { id: 'completed', name: 'Đã hoàn thành', value: completedIssuesCount, color: '#16A34A' },
    { id: 'started', name: 'Đang làm', value: inProgressCount, color: '#3f76ff' },
    { id: 'unstarted', name: 'Chưa làm', value: unstartedCount, color: '#F59E0B' },
    { id: 'backlog', name: 'Backlog', value: backlogCount, color: '#6B7280' },
  ];

  return (
    <ProjectPermissionGuard permissions={[PROJECT_PERMISSION.TASK_READ]}>
    <div className="h-full w-full overflow-auto p-4 lg:p-6 bg-[#f8fafc] dark:bg-[#0c111d] select-none">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#3f76ff] text-white flex items-center justify-center text-xs font-bold shrink-0">
              ⏱
            </span>
            <h2 className="text-lg font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Chu kỳ phát triển (Cycles)
            </h2>
          </div>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
            Lập kế hoạch sprint, theo dõi tiến độ hoàn thành và biểu đồ năng lực theo từng chu kỳ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-[#e2e8f0] bg-white p-1 text-xs font-medium dark:border-[#1e293b] dark:bg-[#131b2e]">
            <button
              onClick={() => setActiveCycleTab('active')}
              className={`rounded-md px-3 py-1.5 cursor-pointer transition-colors ${
                activeCycleTab === 'active'
                  ? 'bg-[#3f76ff] text-white font-semibold'
                  : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
              }`}
            >
              Chu kỳ hiện tại ({activeCycles.length})
            </button>
            <button
              onClick={() => setActiveCycleTab('upcoming')}
              className={`rounded-md px-3 py-1.5 cursor-pointer transition-colors ${
                activeCycleTab === 'upcoming'
                  ? 'bg-[#3f76ff] text-white font-semibold'
                  : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
              }`}
            >
              Sắp tới ({upcomingCycles.length})
            </button>
          </div>

          {canManageCycles && (
            <button
              onClick={() => setIsNewCycleOpen(true)}
              className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors shrink-0"
            >
              <span>+ Tạo chu kỳ</span>
            </button>
          )}
        </div>
      </div>

      {canManageCycles && isNewCycleOpen && (
        <form
          onSubmit={handleCreateCycle}
          className="mb-6 p-4 rounded-xl border border-[#3f76ff]/30 bg-white dark:bg-[#131b2e] shadow-md space-y-3"
        >
          <div className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
            Tạo chu kỳ mới
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tên chu kỳ (VD: Cycle 04: Cải thiện hiệu năng...)"
              className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
              required
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Mục tiêu chu kỳ..."
              className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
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
              <label className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mb-1">Ngày kết thúc</label>
              <PlaneDatePicker
                ariaLabel="Ngày kết thúc"
                value={newEnd}
                onChange={setNewEnd}
                align="right"
                className="w-full"
                triggerClassName="h-8 py-1.5 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsNewCycleOpen(false)}
              className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs text-[#64748b] dark:text-[#94a3b8] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#3f76ff] text-white text-xs font-semibold cursor-pointer hover:bg-[#2b64f3]"
            >
              Lưu chu kỳ
            </button>
          </div>
        </form>
      )}

      {activeCycleTab === 'active' && (
        <div className="space-y-6">
          {activeCycles.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#cbd5e1] dark:border-[#334155] py-16 text-center text-xs text-[#94a3b8]">
              Chưa có chu kỳ nào đang hoạt động. Nhấn &ldquo;+ Tạo chu kỳ&rdquo; để bắt đầu.
            </div>
          )}
          {activeCycles.map((cycle) => (
            <div
              key={cycle.id}
              className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e]"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#10b981]">
                      Đang chạy
                    </span>
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      · {cycle.startDate} đến {cycle.endDate}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc] mt-1">
                    {cycle.title}
                  </h3>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                    {cycle.description}
                  </p>
                </div>

                {canCreateTask && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsCreateModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                    >
                      + Thêm thẻ vào chu kỳ
                    </button>
                  </div>
                )}
              </div>

              <div className="mb-6 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#64748b] dark:text-[#94a3b8]">Tiến độ chu kỳ</span>
                  <span className="font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    {progressPercent}% hoàn thành ({completedIssuesCount}/{totalIssuesCount} thẻ)
                  </span>
                </div>
                <SegmentedProgress size="lg" data={cycleProgressSegments} className="my-2" />
                <div className="flex items-center gap-4 text-[11px] text-[#64748b] dark:text-[#94a3b8] pt-1">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                    Hoàn thành: {completedIssuesCount}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#3f76ff]" />
                    Đang làm: {inProgressCount}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                    Chưa bắt đầu: {unstartedCount}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#6B7280]" />
                    Backlog: {backlogCount}
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wider mb-2">
                  Danh sách thẻ trong chu kỳ ({issues.length})
                </div>
                <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b] rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] overflow-hidden">
                  {issues.map((issue) => {
                    const assignee = members.find((m) => m.id === issue.assigneeId);
                    return (
                      <div
                        key={issue.id}
                        onClick={() => setActiveModalIssue(issue)}
                        className="flex items-center justify-between px-3 py-2.5 bg-white dark:bg-[#131b2e] hover:bg-[#f8fafc] dark:hover:bg-[#1a2333] cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlaneStatusIcon columnId={issue.columnId} />
                          <span className="text-xs font-mono font-bold text-[#64748b] dark:text-[#94a3b8] shrink-0">
                            {issue.key}
                          </span>
                          <span className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] truncate">
                            {issue.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <PlanePriorityIcon priority={issue.priority} />
                          {assignee && (
                            <PlaneAvatar
                              user={assignee}
                              size="w-5 h-5"
                              title={assignee.name}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeCycleTab === 'upcoming' && (
        upcomingCycles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#cbd5e1] dark:border-[#334155] py-16 text-center text-xs text-[#94a3b8]">
            Chưa có chu kỳ dự kiến nào.
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {upcomingCycles.map((cycle) => (
            <div
              key={cycle.id}
              className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] dark:text-[#94a3b8]">
                    Dự kiến
                  </span>
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    {cycle.startDate} đến {cycle.endDate}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] mt-2">
                  {cycle.title}
                </h4>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {cycle.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#e2e8f0] dark:border-[#1e293b] flex items-center justify-between">
                <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                  0 thẻ công việc
                </span>
                {canCreateTask && (
                  <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="text-xs font-semibold text-[#3f76ff] hover:underline cursor-pointer"
                  >
                    + Thêm thẻ
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        )
      )}
    </div>
    </ProjectPermissionGuard>
  );
}

