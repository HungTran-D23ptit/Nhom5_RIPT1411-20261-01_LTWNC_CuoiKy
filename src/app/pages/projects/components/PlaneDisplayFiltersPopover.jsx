import { useState, useRef, useEffect } from 'react';
import { useProject } from '../context/ProjectContext';
import { PlaneStatusIcon } from './PlaneStatusIcon';
import { PlanePriorityIcon } from './PlanePriorityIcon';
import PlaneAvatar from './PlaneAvatar';

export function PlaneDisplayPopover() {
  const {
    groupBy,
    setGroupBy,
    orderBy,
    setOrderBy,
    displayProperties,
    setDisplayProperties,
  } = useProject();

  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleProperty = (propKey) => {
    setDisplayProperties((prev) => ({
      ...prev,
      [propKey]: !prev[propKey],
    }));
  };

  const propertyOptions = [
    { key: 'key', label: 'Mã định danh (ID)' },
    { key: 'priority', label: 'Độ ưu tiên' },
    { key: 'assignee', label: 'Người thực hiện' },
    { key: 'dueDate', label: 'Hạn chót' },
    { key: 'subtasks', label: 'Tiến độ việc phụ' },
    { key: 'labels', label: 'Nhãn dán' },
  ];

  return (
    <div className="relative inline-block shrink-0" ref={popoverRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
          isOpen
            ? 'border-[#3f76ff] bg-[#eff6ff] text-[#2563eb] ring-2 ring-[#3f76ff]/20 dark:bg-[#1e293b] dark:border-[#3f76ff] dark:text-[#3f76ff]'
            : 'border-[#e2e8f0] bg-white text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc] dark:hover:bg-[#1e293b]'
        }`}
      >
        <svg className="w-3.5 h-3.5 text-[#64748b] dark:text-[#94a3b8] shrink-0" viewBox="0 0 20 20" fill="currentColor">
          <path d="M5 4a1 1 0 00-2 0v7.268a2 2 0 000 3.464V16a1 1 0 102 0v-1.268a2 2 0 000-3.464V4zM11 4a1 1 0 10-2 0v1.268a2 2 0 000 3.464V16a1 1 0 102 0V8.732a2 2 0 000-3.464V4zM16 3a1 1 0 011 1v7.268a2 2 0 010 3.464V16a1 1 0 11-2 0v-1.268a2 2 0 010-3.464V4a1 1 0 011-1z" />
        </svg>
        <span>Hiển thị</span>
        <svg className={`w-3 h-3 text-[#64748b] transition-transform ${isOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 z-50 w-72 rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-xl dark:border-[#1e293b] dark:bg-[#0c111d] text-xs space-y-4 animate-fade-in">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2">
              Sắp xếp theo (Order by)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { key: 'manual', label: 'Thứ tự thủ công' },
                { key: 'priority', label: 'Độ ưu tiên' },
                { key: 'dueDate', label: 'Hạn chót' },
                { key: 'created', label: 'Ngày tạo' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setOrderBy(opt.key)}
                  className={`px-2 py-1.5 rounded-md text-[11px] font-medium text-left cursor-pointer transition-colors ${
                    orderBy === opt.key
                      ? 'bg-[#3f76ff] text-white'
                      : 'bg-[#f1f5f9] dark:bg-[#1e293b] text-[#475569] dark:text-[#94a3b8] hover:bg-[#e2e8f0] dark:hover:bg-[#334155]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2">
              Gom nhóm theo (Group by)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { key: 'state', label: 'Trạng thái' },
                { key: 'priority', label: 'Độ ưu tiên' },
                { key: 'assignee', label: 'Người thực hiện' },
                { key: 'none', label: 'Không gom nhóm' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setGroupBy(opt.key)}
                  className={`px-2 py-1.5 rounded-md text-[11px] font-medium text-left cursor-pointer transition-colors ${
                    groupBy === opt.key
                      ? 'bg-[#3f76ff] text-white'
                      : 'bg-[#f1f5f9] dark:bg-[#1e293b] text-[#475569] dark:text-[#94a3b8] hover:bg-[#e2e8f0] dark:hover:bg-[#334155]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2">
              Thuộc tính hiển thị trên thẻ (Properties)
            </div>
            <div className="space-y-1.5">
              {propertyOptions.map((prop) => {
                const checked = Boolean(displayProperties[prop.key]);
                return (
                  <label
                    key={prop.key}
                    onClick={() => toggleProperty(prop.key)}
                    className="flex items-center justify-between p-1.5 rounded-md hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e] cursor-pointer"
                  >
                    <span className="text-xs text-[#0f172a] dark:text-[#f8fafc]">
                      {prop.label}
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {}}
                      className="h-4 w-4 rounded border-[#cbd5e1] text-[#3f76ff] focus:ring-[#3f76ff] cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function PlaneFiltersPopover() {
  const {
    columns,
    members,
    labels,
    labelsStatus,
    activeFilters,
    setActiveFilters,
    clearAllFilters,
  } = useProject();

  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const totalActive =
    activeFilters.states.length +
    activeFilters.priorities.length +
    activeFilters.assignees.length +
    activeFilters.labels.length;

  const toggleStateFilter = (colId) => {
    setActiveFilters((prev) => ({
      ...prev,
      states: prev.states.includes(colId)
        ? prev.states.filter((c) => c !== colId)
        : [...prev.states, colId],
    }));
  };

  const togglePriorityFilter = (prio) => {
    setActiveFilters((prev) => ({
      ...prev,
      priorities: prev.priorities.includes(prio)
        ? prev.priorities.filter((p) => p !== prio)
        : [...prev.priorities, prio],
    }));
  };

  const toggleAssigneeFilter = (memId) => {
    setActiveFilters((prev) => ({
      ...prev,
      assignees: prev.assignees.includes(memId)
        ? prev.assignees.filter((m) => m !== memId)
        : [...prev.assignees, memId],
    }));
  };

  const prioritiesList = [
    { id: 'urgent', title: 'Urgent' },
    { id: 'high', title: 'High' },
    { id: 'medium', title: 'Medium' },
    { id: 'low', title: 'Low' },
    { id: 'none', title: 'Không ưu tiên' },
  ];

  return (
    <div className="relative inline-block shrink-0" ref={popoverRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
          totalActive > 0 || isOpen
            ? 'border-[#3f76ff] bg-[#eff6ff] text-[#2563eb] ring-2 ring-[#3f76ff]/20 dark:bg-[#1e293b] dark:border-[#3f76ff] dark:text-[#3f76ff]'
            : 'border-[#e2e8f0] bg-white text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc] dark:hover:bg-[#1e293b]'
        }`}
      >
        <svg className="w-3.5 h-3.5 text-[#64748b] dark:text-[#94a3b8] shrink-0" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M3 3a1 1 0 011-1h12a1 1 0 011 1v3a1 1 0 01-.293.707L12 11.414V15a1 1 0 01-.293.707l-2 2A1 1 0 018 17v-5.586L3.293 6.707A1 1 0 013 6V3z" clipRule="evenodd" />
        </svg>
        <span>Bộ lọc</span>
        {totalActive > 0 && (
          <span className="w-4 h-4 rounded-full bg-[#3f76ff] text-white flex items-center justify-center text-[10px] font-bold">
            {totalActive}
          </span>
        )}
        <svg className={`w-3 h-3 text-[#64748b] transition-transform ${isOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 z-50 w-80 rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-xl dark:border-[#1e293b] dark:bg-[#0c111d] text-xs space-y-4 animate-fade-in max-h-[80vh] overflow-y-auto">
          <div className="flex items-center justify-between pb-2 border-b border-[#e2e8f0] dark:border-[#1e293b]">
            <span className="font-bold text-[#0f172a] dark:text-[#f8fafc]">Bộ lọc thẻ</span>
            {totalActive > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-[11px] font-semibold text-[#ef4444] hover:underline cursor-pointer"
              >
                Xóa tất cả bộ lọc ({totalActive})
              </button>
            )}
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2">
              Trạng thái ({columns.length})
            </div>
            <div className="space-y-1">
              {columns.map((col) => {
                const isSelected = activeFilters.states.includes(col.id);
                return (
                  <div
                    key={col.id}
                    onClick={() => toggleStateFilter(col.id)}
                    className={`flex items-center justify-between p-1.5 rounded-md cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#3f76ff]/10 text-[#3f76ff] font-semibold'
                        : 'hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e] text-[#0f172a] dark:text-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PlaneStatusIcon columnId={col.id} className="w-3.5 h-3.5" />
                      <span className="truncate">{col.title}</span>
                    </div>
                    {isSelected && <span className="text-[#3f76ff] font-bold">✓</span>}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2">
              Độ ưu tiên ({prioritiesList.length})
            </div>
            <div className="space-y-1">
              {prioritiesList.map((prio) => {
                const isSelected = activeFilters.priorities.includes(prio.id);
                return (
                  <div
                    key={prio.id}
                    onClick={() => togglePriorityFilter(prio.id)}
                    className={`flex items-center justify-between p-1.5 rounded-md cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#3f76ff]/10 text-[#3f76ff] font-semibold'
                        : 'hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e] text-[#0f172a] dark:text-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PlanePriorityIcon priority={prio.id} />
                      <span className="truncate">{prio.title}</span>
                    </div>
                    {isSelected && <span className="text-[#3f76ff] font-bold">✓</span>}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] mb-2">
              Người thực hiện ({members.length})
            </div>
            <div className="space-y-1">
              {members.map((mem) => {
                const isSelected = activeFilters.assignees.includes(mem.id);
                return (
                  <div
                    key={mem.id}
                    onClick={() => toggleAssigneeFilter(mem.id)}
                    className={`flex items-center justify-between p-1.5 rounded-md cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#3f76ff]/10 text-[#3f76ff] font-semibold'
                        : 'hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e] text-[#0f172a] dark:text-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PlaneAvatar user={mem} size="w-4 h-4" textSize="text-[8px]" />
                      <span className="truncate">{mem.name}</span>
                    </div>
                    {isSelected && <span className="text-[#3f76ff] font-bold">✓</span>}
                  </div>
                );
              })}
            </div>
          </div>
          <fieldset className="space-y-1">
            <legend className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Nhãn</legend>
            {labelsStatus === 'loading' && <p className="text-xs text-slate-500">Đang tải nhãn…</p>}
            {labelsStatus === 'ready' && !labels.length && <p className="text-xs text-slate-500">Dự án chưa có nhãn.</p>}
            {labelsStatus === 'error' && !labels.length && <p className="text-xs text-slate-500">Chưa tải được nhãn.</p>}
            {labels?.map((label) => <label key={label.id} className="flex items-center gap-2 rounded-md px-1.5 py-1 text-xs">
              <input type="checkbox" checked={activeFilters.labels.includes(label.id)} onChange={(event) => {
                const checked = event.target.checked;
                setActiveFilters((prev) => ({
                  ...prev, labels: checked ? [...new Set([...prev.labels, label.id])] : prev.labels.filter((id) => id !== label.id),
                }));
              }} />
              <span className="size-2 rounded-full" style={{ backgroundColor: label.color }} />
              <span className="truncate">{label.name}</span>
            </label>)}
          </fieldset>
        </div>
      )}
    </div>
  );
}

