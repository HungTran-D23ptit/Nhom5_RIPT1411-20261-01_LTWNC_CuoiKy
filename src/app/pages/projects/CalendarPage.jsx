import { useEffect, useMemo, useState } from 'react';
import { getProjectTaskCalendarApi } from 'api/board.api';
import { taskCalendarDay } from 'src/features/kanban/constants';
import { kanbanErrorMessage } from 'src/features/kanban/errors';
import { toIssue } from 'src/features/kanban/mappers';
import { unwrapData } from 'src/features/shared/types/api';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import ProjectPermissionGuard from 'middleware/ProjectPermissionGuard';
import { PlanePriorityIcon } from './components/PlanePriorityIcon';

const calendarDay = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const currentCalendarMonth = () => {
  const [year, month] = taskCalendarDay().split('-').map(Number);
  return new Date(year, month - 1, 1);
};

export default function CalendarPage() {
  const {
    activeProjectId,
    taskDataRevision,
    canCreateTasks,
    filteredIssues,
    columns,
    setActiveModalIssue,
    setIsCreateModalOpen,
    hasProjectPermission,
    isProjectClosed,
  } = useProject();
  const canCreateTask =
    canCreateTasks &&
    hasProjectPermission(PROJECT_PERMISSION.TASK_CREATE) &&
    !isProjectClosed;
  const [currentDate, setCurrentDate] = useState(currentCalendarMonth);
  const todayIso = taskCalendarDay();
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'Tháng 1',
    'Tháng 2',
    'Tháng 3',
    'Tháng 4',
    'Tháng 5',
    'Tháng 6',
    'Tháng 7',
    'Tháng 8',
    'Tháng 9',
    'Tháng 10',
    'Tháng 11',
    'Tháng 12',
  ];

  const daysOfWeek = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  const calendarDays = useMemo(() => {
    const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];

    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevDate = new Date(year, month - 1, d);
      const iso = calendarDay(prevDate);
      days.push({ dayNumber: d, dateStr: iso, isCurrentMonth: false });
    }

    for (let i = 1; i <= daysInMonth; i++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      days.push({ dayNumber: i, dateStr: iso, isCurrentMonth: true });
    }

    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(year, month + 1, i);
      const iso = calendarDay(nextDate);
      days.push({ dayNumber: i, dateStr: iso, isCurrentMonth: false });
    }

    return days;
  }, [year, month]);

  const from = calendarDays[0].dateStr;
  const to = calendarDays.at(-1).dateStr;
  const key = `${activeProjectId}:${from}:${to}:${taskDataRevision}:${retry}`;
  const current = result?.key === key ? result : null;
  useEffect(() => {
    if (!activeProjectId) return;
    const controller = new AbortController();
    const load = async () => {
      const issues = new Map();
      let totalPages = 1;
      for (let page = 1; page <= totalPages; page++) {
        const response = await getProjectTaskCalendarApi(activeProjectId, { from, to, page, limit: 100 }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const { items, meta } = unwrapData(response.data);
        for (const item of items) issues.set(item.id, toIssue(item));
        totalPages = meta.totalPages;
      }
      setResult({ key, issues: [...issues.values()] });
    };
    load().catch((error) => { if (!controller.signal.aborted) setResult({ key, error }); });
    return () => controller.abort();
  }, [activeProjectId, from, to, key]);

  const unscheduledIssues = filteredIssues.filter((i) => !i.dueDate);

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const resetToToday = () => setCurrentDate(currentCalendarMonth());

  return (
    <ProjectPermissionGuard permissions={[PROJECT_PERMISSION.TASK_READ]}>
    <div className="h-full flex flex-col bg-[#f8fafc] dark:bg-[#0c111d] overflow-hidden select-none">
      <div className="h-12 border-b border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
            {monthNames[month]}, {year}
          </h2>

          <div className="flex items-center rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] overflow-hidden bg-white dark:bg-[#131b2e]">
            <button
              onClick={prevMonth}
              className="p-1 px-2.5 text-xs text-[#64748b] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] transition-colors cursor-pointer"
            >
              ←
            </button>
            <button
              onClick={resetToToday}
              className="px-2.5 py-1 text-xs font-semibold text-[#0f172a] hover:bg-[#f1f5f9] dark:text-white dark:hover:bg-[#1e293b] border-x border-[#e2e8f0] dark:border-[#1e293b] transition-colors cursor-pointer"
            >
              Hôm nay
            </button>
            <button
              onClick={nextMonth}
              className="p-1 px-2.5 text-xs text-[#64748b] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] transition-colors cursor-pointer"
            >
              →
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
            {current?.issues?.length ?? 0} công việc trong lịch
          </span>

          {canCreateTask && (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors shrink-0"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Tạo thẻ mới</span>
            </button>
          )}
        </div>
      </div>

      {activeProjectId && !current && <p role="status" className="p-2 text-sm">Đang tải lịch công việc…</p>}
      {current?.error && <p role="alert" className="p-2 text-sm text-red-600">{kanbanErrorMessage(current.error)} <button type="button" className="underline" onClick={() => setRetry(retry + 1)}>Thử lại</button></p>}
      {current?.issues?.length === 0 && <p className="p-2 text-sm text-slate-500">Chưa có công việc trong khoảng ngày này.</p>}

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col overflow-y-auto">
          <div className="grid grid-cols-7 border-b border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] text-[11px] font-bold text-[#64748b] dark:text-[#94a3b8] text-center py-2 shrink-0">
            {daysOfWeek.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="flex-1 grid grid-cols-7 grid-rows-5 gap-px bg-[#e2e8f0] dark:bg-[#1e293b] auto-rows-fr">
            {calendarDays.map((cell, idx) => {
              const cellIssues = current?.issues?.filter((issue) => (issue.startDate || issue.dueDate) <= cell.dateStr && issue.dueDate >= cell.dateStr) ?? [];
              const isToday = cell.dateStr === todayIso;

              return (
                <div
                  key={idx}
                  className={`min-h-[105px] p-1.5 flex flex-col bg-white dark:bg-[#0c111d] transition-colors ${
                    !cell.isCurrentMonth ? 'opacity-40 bg-[#f8fafc] dark:bg-[#080d1a]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1 px-1">
                    <span
                      className={`text-xs font-semibold rounded-full w-5 h-5 flex items-center justify-center ${
                        isToday
                          ? 'bg-[#3f76ff] text-white font-bold'
                          : 'text-[#475569] dark:text-[#cbd5e1]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {cellIssues.length > 0 && (
                      <span className="text-[10px] text-[#94a3b8] font-bold">
                        {cellIssues.length}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-1">
                    {cellIssues.map((iss) => {
                      const col = columns.find((c) => c.id === iss.columnId);
                      return (
                        <button
                          type="button"
                          key={iss.id}
                          onClick={() => setActiveModalIssue(iss)}
                          className="w-full px-1.5 py-1 rounded-md border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] hover:border-[#3f76ff] shadow-2xs cursor-pointer transition-all flex items-center gap-1.5 min-w-0 text-left"
                        >
                          <span className="shrink-0 scale-75">
                            <PlanePriorityIcon priority={iss.priority} />
                          </span>
                          <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8] shrink-0">
                            {iss.key}
                          </span>
                          <span className="text-[11px] font-medium text-[#0f172a] dark:text-[#f8fafc] truncate flex-1">
                            {iss.title}
                          </span>
                          {col && (
                            <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#3f76ff]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {unscheduledIssues.length > 0 && (
          <div className="w-64 shrink-0 border-l border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] flex flex-col">
            <div className="p-3 border-b border-[#e2e8f0] dark:border-[#1e293b] text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] flex items-center justify-between">
              <span>Chưa xếp ngày ({unscheduledIssues.length})</span>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {unscheduledIssues.map((iss) => (
                <div
                  key={iss.id}
                  onClick={() => setActiveModalIssue(iss)}
                  className="p-2 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] hover:border-[#3f76ff] cursor-pointer transition-colors shadow-2xs"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <PlanePriorityIcon priority={iss.priority} />
                    <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8]">
                      {iss.key}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] line-clamp-2">
                    {iss.title}
                  </h4>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
    </ProjectPermissionGuard>
  );
}
