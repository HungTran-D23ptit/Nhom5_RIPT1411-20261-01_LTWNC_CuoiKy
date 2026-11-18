import { useState } from 'react';
import { useProject } from './context/ProjectContext';
import { SegmentedProgress } from './components/SegmentedProgress';

export default function ModulesPage() {
  const { modules, setModules, members, issues } = useProject();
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

        <button
          onClick={() => setIsNewModuleOpen(true)}
          className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors shrink-0"
        >
          <span>+ Phân hệ mới</span>
        </button>
      </div>

      {isNewModuleOpen && (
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
            <select
              value={newLeadId}
              onChange={(e) => setNewLeadId(e.target.value)}
              className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  Trưởng phân hệ: {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mb-1">Ngày bắt đầu</label>
              <input
                type="date"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                className="w-full h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
              />
            </div>
            <div>
              <label className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mb-1">Hạn mục tiêu</label>
              <input
                type="date"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                className="w-full h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
        {modules.map((mod, idx) => {
          const lead = members.find((m) => m.id === mod.leadId);
          const percent = mod.status === 'completed' ? 100 : idx === 1 ? 65 : idx === 2 ? 40 : 15;
          const assignedCount = issues.length > 0 ? Math.max(2, Math.floor(issues.length / 2)) : 3;
          const completedCount = Math.round((assignedCount * percent) / 100);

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
                  {lead && (
                    <div className="flex items-center gap-1.5 text-[#0f172a] dark:text-[#f8fafc] font-medium">
                      <img
                        src={lead.avatar}
                        alt={lead.name}
                        className="w-5 h-5 rounded-full object-cover ring-1 ring-[#e2e8f0] dark:ring-[#1e293b]"
                      />
                      <span>{lead.name}</span>
                    </div>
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
    </div>
  );
}

