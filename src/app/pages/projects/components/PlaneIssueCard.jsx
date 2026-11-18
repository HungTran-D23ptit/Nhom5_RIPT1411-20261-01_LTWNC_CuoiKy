import { useState, useRef, useEffect } from 'react';
import { PlanePriorityIcon } from './PlanePriorityIcon';
import { PlaneStatusIcon } from './PlaneStatusIcon';
import { PlaneDropdown } from './PlaneDropdown';
import { useProject } from '../context/ProjectContext';

export function PlaneIssueCard({ issue }) {
  const {
    members,
    columns,
    setActiveModalIssue,
    moveTask,
    updateIssue,
    deleteIssue,
    displayProperties,
  } = useProject();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const assignee = members.find((m) => m.id === issue.assigneeId);
  const currentColumn = columns.find((c) => c.id === issue.columnId) || columns[0];

  const completedSubtasks = (issue.subtasks || []).filter((s) => s.completed).length;
  const totalSubtasks = (issue.subtasks || []).length;

  const isOverdue =
    issue.dueDate &&
    new Date(issue.dueDate).getTime() < Date.now() &&
    issue.columnId !== 'col-done';

  const handleDragStart = (e) => {
    e.dataTransfer.setData('text/plain', issue.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const columnDropdownOptions = columns.map((col) => ({
    value: col.id,
    label: col.title,
    badge: col.id.replace('col-', '').toUpperCase(),
    icon: <PlaneStatusIcon columnId={col.id} />,
  }));

  const assigneeDropdownOptions = members.map((m) => ({
    value: m.id,
    label: m.name,
    sublabel: m.email || m.role,
    badge: m.role?.slice(0, 3).toUpperCase() || 'MEM',
    icon: (
      <img
        src={m.avatar}
        alt={m.name}
        className="w-5 h-5 rounded-full object-cover shrink-0 ring-1 ring-[#e2e8f0] dark:ring-[#1e293b]"
      />
    ),
  }));

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onClick={() => setActiveModalIssue(issue)}
      className="group relative cursor-pointer select-none rounded-xl border border-[#e2e8f0] bg-white p-3.5 shadow-2xs transition-all duration-200 hover:border-[#cbd5e1] hover:shadow-md dark:border-[#1e293b] dark:bg-[#131b2e] dark:hover:border-[#334155]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {displayProperties?.priority !== false && <PlanePriorityIcon priority={issue.priority} />}
          {displayProperties?.key !== false && (
            <span className="font-mono text-[11px] font-semibold text-[#64748b] hover:text-[#3f76ff] dark:text-[#94a3b8] dark:hover:text-[#3f76ff] truncate">
              {issue.key}
            </span>
          )}
        </div>

        <div className="relative flex items-center" ref={menuRef} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[#94a3b8] opacity-0 group-hover:opacity-100 hover:bg-[#f1f5f9] hover:text-[#0f172a] dark:hover:bg-[#1e293b] dark:hover:text-white transition-opacity cursor-pointer"
            title="Thao tác nhanh"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M6 10a2 2 0 11-4 0 2 2 0 014 0zM12 10a2 2 0 11-4 0 2 2 0 014 0zM16 12a2 2 0 100-4 2 2 0 000 4z" />
            </svg>
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-xl border border-[#e2e8f0] bg-white p-1 shadow-xl dark:border-[#1e293b] dark:bg-[#0c111d] text-xs">
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  setActiveModalIssue(issue);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#0f172a] hover:bg-[#f8fafc] dark:text-[#f8fafc] dark:hover:bg-[#1e293b] cursor-pointer"
              >
                <svg className="h-3.5 w-3.5 text-[#64748b]" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                </svg>
                <span>Xem chi tiết</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  deleteIssue(issue.id);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#ef4444] hover:bg-[#fee2e2] dark:hover:bg-[#450a0a]/40 cursor-pointer"
              >
                <svg className="h-3.5 w-3.5 text-[#ef4444]" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span>Xóa thẻ</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <h4 className="mt-2 text-xs sm:text-[13px] font-medium text-[#0f172a] dark:text-[#f8fafc] leading-snug line-clamp-2">
        {issue.title}
      </h4>

      {displayProperties?.labels !== false && issue.labels && issue.labels.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {issue.labels.map((label, index) => (
            <span
              key={index}
              className="inline-flex items-center gap-1 rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-medium text-[#475569] dark:bg-[#1e293b] dark:text-[#94a3b8]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#3f76ff]" />
              {label}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-[#f1f5f9] pt-2.5 text-xs text-[#64748b] dark:border-[#1e293b] dark:text-[#94a3b8]">
        <div className="flex items-center gap-2">
          {displayProperties?.state !== false && (
            <div onClick={(e) => e.stopPropagation()}>
              <PlaneDropdown
                value={issue.columnId}
                onChange={(newColId) => moveTask(issue.id, newColId)}
                options={columnDropdownOptions}
                searchPlaceholder="Trạng thái..."
                dropdownWidth="w-56"
                customTrigger={(item) => (
                  <div
                    title={`Trạng thái: ${item?.label}`}
                    className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#475569] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                  >
                    <PlaneStatusIcon columnId={issue.columnId} className="w-3.5 h-3.5" />
                    <span className="max-w-[80px] truncate">{item?.label || currentColumn.title}</span>
                  </div>
                )}
              />
            </div>
          )}

          {displayProperties?.subtasks !== false && totalSubtasks > 0 && (
            <span
              title={`Checklist: ${completedSubtasks}/${totalSubtasks}`}
              className={`flex items-center gap-1 text-[11px] font-medium ${
                completedSubtasks === totalSubtasks
                  ? 'text-[#10b981]'
                  : 'text-[#64748b] dark:text-[#94a3b8]'
              }`}
            >
              <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              {completedSubtasks}/{totalSubtasks}
            </span>
          )}

          {issue.comments && issue.comments.length > 0 && (
            <span title={`${issue.comments.length} bình luận`} className="flex items-center gap-1 text-[11px]">
              <svg className="h-3 w-3 text-[#94a3b8]" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd" />
              </svg>
              {issue.comments.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {displayProperties?.dueDate !== false && issue.dueDate && (
            <span
              title={`Hạn chót: ${issue.dueDate}`}
              className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                isOverdue
                  ? 'bg-[#fee2e2] text-[#ef4444] dark:bg-[#450a0a] dark:text-[#f87171]'
                  : 'text-[#64748b] dark:text-[#94a3b8]'
              }`}
            >
              <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
              </svg>
              {issue.dueDate}
            </span>
          )}

          {displayProperties?.assignee !== false && (
            <div onClick={(e) => e.stopPropagation()}>
              <PlaneDropdown
                value={issue.assigneeId}
                onChange={(newAssigneeId) => updateIssue(issue.id, { assigneeId: newAssigneeId })}
                options={assigneeDropdownOptions}
                searchPlaceholder="Giao cho..."
                dropdownWidth="w-60"
                align="right"
                customTrigger={() => (
                  assignee ? (
                    <img
                      src={assignee.avatar}
                      alt={assignee.name}
                      title={`Người làm: ${assignee.name}`}
                      className="h-5 w-5 rounded-full object-cover ring-1 ring-[#e2e8f0] hover:ring-2 hover:ring-[#3f76ff] dark:ring-[#1e293b] cursor-pointer transition-all"
                    />
                  ) : (
                    <div
                      title="Chưa gán người làm"
                      className="h-5 w-5 rounded-full border border-dashed border-[#cbd5e1] hover:border-[#3f76ff] dark:border-[#334155] flex items-center justify-center text-[10px] text-[#94a3b8] cursor-pointer"
                    >
                      ?
                    </div>
                  )
                )}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
