import { useState } from 'react';
import { daysUntilDue } from 'src/features/kanban/constants';
import { kanbanErrorMessage } from 'src/features/kanban/errors';
import { useProject } from './context/ProjectContext';
import { PlaneDropdown } from './components/PlaneDropdown';
import { PlanePriorityIcon } from './components/PlanePriorityIcon';
import { PlaneStatusIcon } from './components/PlaneStatusIcon';
import PlaneAvatar from './components/PlaneAvatar';

export default function ListPage() {
  const {
    columns,
    filteredIssues,
    taskRowsLoading,
    taskRowsError,
    retryTaskRows,
    members,
    setActiveModalIssue,
    moveTask,
    updateIssue,
    assignIssue,
    canWriteTasks,
    deleteIssue,
    bulkUpdateIssues,
    bulkDeleteIssues,
  } = useProject();

  const [selectedIssueIds, setSelectedIssueIds] = useState([]);

  const toggleSelectAll = () => {
    if (selectedIssueIds.length === filteredIssues.length) {
      setSelectedIssueIds([]);
    } else {
      setSelectedIssueIds(filteredIssues.map((i) => i.id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIssueIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const columnDropdownOptions = columns.map((col) => ({
    value: col.id,
    label: col.title,
    sublabel: col.wipLimit ? `Giới hạn: ${col.wipLimit} thẻ` : 'Không giới hạn',
    badge: col.id.replace('col-', '').toUpperCase(),
    icon: <PlaneStatusIcon stateGroup={col.statusGroup} />,
  }));

  const priorityDropdownOptions = [
    {
      value: 'urgent',
      label: 'Urgent',
      sublabel: 'Khẩn cấp - Cần làm ngay',
      badge: 'URG',
      icon: <PlanePriorityIcon priority="urgent" />,
    },
    {
      value: 'high',
      label: 'High',
      sublabel: 'Ưu tiên cao',
      badge: 'HI',
      icon: <PlanePriorityIcon priority="high" />,
    },
    {
      value: 'medium',
      label: 'Medium',
      sublabel: 'Ưu tiên trung bình',
      badge: 'MED',
      icon: <PlanePriorityIcon priority="medium" />,
    },
    {
      value: 'low',
      label: 'Low',
      sublabel: 'Ưu tiên thấp',
      badge: 'LOW',
      icon: <PlanePriorityIcon priority="low" />,
    },
    { value: 'none', label: 'Không ưu tiên', icon: <PlanePriorityIcon priority="none" /> },
  ];

  const assigneeDropdownOptions = members.map((m) => ({
    value: m.id,
    label: m.name,
    sublabel: m.email || m.role,
    badge: m.role?.slice(0, 3).toUpperCase() || 'MEM',
    icon: <PlaneAvatar user={m} size="w-5 h-5" />,
  }));

  return (
    <div className="h-full w-full overflow-auto p-4 lg:p-6 bg-[#f8fafc] dark:bg-[#0c111d] pb-40 select-none">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc]">
            Tất cả công việc
          </span>
          <span className="rounded-full bg-[#e2e8f0] px-2 py-0.5 font-mono text-[11px] font-medium text-[#64748b] dark:bg-[#1e293b] dark:text-[#94a3b8]">
            {filteredIssues.length}
          </span>
          {selectedIssueIds.length > 0 && (
            <span className="text-xs font-medium text-[#3f76ff]">
              Đã chọn {selectedIssueIds.length} thẻ
            </span>
          )}
        </div>
      </div>

      {taskRowsLoading && <p role="status" className="mb-3 text-xs text-slate-500">Đang tải danh sách công việc…</p>}
      {taskRowsError && <p role="alert" className="mb-3 text-xs text-red-600 dark:text-red-400">
        {kanbanErrorMessage(taskRowsError)} <button type="button" className="cursor-pointer font-medium underline" onClick={retryTaskRows}>Thử lại</button>
      </p>}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white shadow-2xs dark:border-[#1e293b] dark:bg-[#131b2e] min-h-[460px]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[11px] font-semibold text-[#64748b] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-[#94a3b8]">
              <th className="w-10 px-4 py-3.5">
                <input
                  type="checkbox"
                  checked={filteredIssues.length > 0 && selectedIssueIds.length === filteredIssues.length}
                  onChange={toggleSelectAll}
                  className="h-3.5 w-3.5 rounded border-[#cbd5e1] text-[#3f76ff] focus:ring-[#3f76ff] cursor-pointer"
                />
              </th>
              <th className="px-3 py-3.5">Mã</th>
              <th className="px-4 py-3.5">Tiêu đề công việc</th>
              <th className="px-4 py-3.5">Trạng thái</th>
              <th className="px-4 py-3.5">Ưu tiên</th>
              <th className="px-4 py-3.5">Người thực hiện</th>
              <th className="px-4 py-3.5">Hạn chót</th>
              <th className="px-4 py-3.5">Checklist</th>
              <th className="w-12 px-3 py-3.5 text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b] font-medium">
            {filteredIssues.map((issue) => {
              const completedSt = (issue.subtasks || []).filter((s) => s.completed).length;
              const totalSt = (issue.subtasks || []).length;
              const progressPct = totalSt > 0 ? Math.round((completedSt / totalSt) * 100) : 0;
              const isSelected = selectedIssueIds.includes(issue.id);

              return (
                <tr
                  key={issue.id}
                  onClick={() => setActiveModalIssue(issue)}
                  className={`group cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#eff6ff]/70 dark:bg-[#1e293b]/70'
                      : 'hover:bg-[#f1f5f9]/70 dark:hover:bg-[#1e293b]/50'
                  }`}
                >
                  <td
                    className="w-10 px-4 py-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectOne(issue.id)}
                      className="h-3.5 w-3.5 rounded border-[#cbd5e1] text-[#3f76ff] focus:ring-[#3f76ff] cursor-pointer"
                    />
                  </td>

                  <td className="px-3 py-3 font-mono text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                    {issue.key}
                  </td>

                  <td className="px-4 py-3">
                    <div className="font-medium text-[#0f172a] hover:text-[#3f76ff] dark:text-[#f8fafc] dark:hover:text-[#3f76ff] transition-colors">
                      {issue.title}
                    </div>
                    {issue.labelItems?.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {issue.labelItems.map((label) => (
                          <span
                            key={label.id}
                            className="inline-flex items-center gap-1 rounded-md bg-[#f1f5f9] px-1.5 py-0.2 text-[10px] text-[#475569] dark:bg-[#1e293b] dark:text-[#94a3b8]"
                          >
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                            {label.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>

                  <td
                    className="px-4 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <PlaneDropdown
                      value={issue.columnId}
                      onChange={(newColId) => moveTask(issue.id, newColId)}
                      options={columnDropdownOptions}
                      searchPlaceholder="Tìm trạng thái..."
                      dropdownWidth="w-60"
                      customTrigger={(selectedItem, isOpen) => (
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-2 py-1 text-xs font-medium text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-white cursor-pointer transition-colors shadow-2xs">
                          {selectedItem?.icon}
                          <span>{selectedItem?.label || 'Chưa xếp cột'}</span>
                          <svg
                            className={`w-3.5 h-3.5 text-[#64748b] transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                      )}
                    />
                  </td>

                  <td
                    className="px-4 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <PlaneDropdown
                      value={issue.priority}
                      onChange={(newPriority) => updateIssue(issue.id, { priority: newPriority })}
                      options={priorityDropdownOptions}
                      searchPlaceholder="Tìm mức ưu tiên..."
                      dropdownWidth="w-56"
                      customTrigger={(selectedItem, isOpen) => (
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-2 py-1 text-xs font-medium text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-white cursor-pointer transition-colors shadow-2xs">
                          {selectedItem?.icon}
                          <span className="capitalize">{selectedItem?.label}</span>
                          <svg
                            className={`w-3.5 h-3.5 text-[#64748b] transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                      )}
                    />
                  </td>

                  <td
                    className="px-4 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <PlaneDropdown
                      value={issue.assigneeId}
                      onChange={(newAssigneeId) => assignIssue(issue.id, newAssigneeId)}
                      disabled={!canWriteTasks}
                      options={assigneeDropdownOptions}
                      searchPlaceholder="Giao cho..."
                      dropdownWidth="w-64"
                      customTrigger={(selectedItem, isOpen) => (
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-2 py-1 text-xs font-medium text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-white cursor-pointer transition-colors shadow-2xs">
                          {selectedItem?.icon}
                          <span>{(issue.assigneeIds ?? [issue.assigneeId]).filter(Boolean).map((id) => members.find((member) => member.id === id)?.name || id).join(', ') || 'Chưa gán'}</span>
                          <svg
                            className={`w-3.5 h-3.5 text-[#64748b] transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                      )}
                    />
                  </td>

                  <td className="px-4 py-3 text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                    {issue.dueDate ? (
                      <span className={`flex items-center gap-1 font-mono text-[11px] ${issue.status !== 'DONE' && daysUntilDue(issue.dueDate) < 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
                        <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                        </svg>
                        {issue.dueDate}
                      </span>
                    ) : (
                      <span className="text-[#cbd5e1]">-</span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-[#64748b] dark:text-[#94a3b8]">
                    {totalSt > 0 ? (
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-2 rounded-full bg-[#e2e8f0] dark:bg-[#1e293b] p-0.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              progressPct === 100
                                ? 'bg-linear-to-r from-emerald-500 to-teal-400'
                                : 'bg-linear-to-r from-blue-500 to-indigo-500'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px]">
                          {completedSt}/{totalSt}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#cbd5e1]">-</span>
                    )}
                  </td>

                  <td
                    className="w-12 px-3 py-3 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => deleteIssue(issue.id)}
                      title="Xóa thẻ"
                      className="opacity-0 group-hover:opacity-100 p-1 text-[#94a3b8] hover:text-[#ef4444] transition-opacity cursor-pointer"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </td>
                </tr>
              );
            })}

            {filteredIssues.length === 0 && !taskRowsLoading && !taskRowsError && (
              <tr>
                <td colSpan={9} className="py-16 text-center text-xs text-[#94a3b8]">
                  Không tìm thấy thẻ công việc nào
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedIssueIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white shadow-2xl dark:border-[#1e293b] dark:bg-[#131b2e] animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center gap-2 pr-3 border-r border-[#e2e8f0] dark:border-[#1e293b]">
            <span className="w-5 h-5 rounded-full bg-[#3f76ff] text-white flex items-center justify-center text-xs font-bold shrink-0">
              {selectedIssueIds.length}
            </span>
            <span className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] whitespace-nowrap">
              Đã chọn {selectedIssueIds.length} thẻ
            </span>
          </div>

          <PlaneDropdown
            labelPrefix="Trạng thái:"
            options={columnDropdownOptions}
            onChange={(newColId) => {
              bulkUpdateIssues(selectedIssueIds, { columnId: newColId });
            }}
            searchPlaceholder="Đổi trạng thái..."
            dropdownWidth="w-56"
            variant="ghost"
          />

          <PlaneDropdown
            labelPrefix="Ưu tiên:"
            options={priorityDropdownOptions}
            onChange={(newPrio) => {
              bulkUpdateIssues(selectedIssueIds, { priority: newPrio });
            }}
            searchPlaceholder="Đổi mức ưu tiên..."
            dropdownWidth="w-56"
            variant="ghost"
          />

          <PlaneDropdown
            labelPrefix="Người làm:"
            options={assigneeDropdownOptions}
            onChange={(newAssigneeId) => {
              bulkUpdateIssues(selectedIssueIds, { assigneeId: newAssigneeId });
            }}
            searchPlaceholder="Chuyển cho..."
            dropdownWidth="w-64"
            variant="ghost"
          />

          <button
            type="button"
            onClick={() => {
              bulkDeleteIssues(selectedIssueIds);
              setSelectedIssueIds([]);
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#ef4444] hover:bg-[#ef4444]/10 cursor-pointer transition-colors whitespace-nowrap"
          >
            Xóa {selectedIssueIds.length} thẻ
          </button>

          <button
            type="button"
            onClick={() => setSelectedIssueIds([])}
            className="p-1 rounded-md text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white cursor-pointer transition-colors"
            title="Bỏ chọn"
          >
            <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
