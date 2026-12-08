import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useProject } from '../context/ProjectContext';
import { useThemeContext } from 'app/contexts/theme/context';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import { PlaneStatusIcon } from './PlaneStatusIcon';
import { PlanePriorityIcon } from './PlanePriorityIcon';
import { MY_TASKS_PATH } from 'src/features/my-tasks/myTasksQuery';

export function PlaneCommandPalette() {
  const {
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    issues,
    setActiveModalIssue,
    setIsCreateModalOpen,
    canCreateTasks,
    projectIsActive,
    hasProjectPermission,
    isProjectClosed,
  } = useProject();

  const { isDark, setThemeMode } = useThemeContext();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isCommandPaletteOpen) {
      setQuery('');
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isCommandPaletteOpen]);

  if (!isCommandPaletteOpen) return null;

  const canCreateTask =
    canCreateTasks &&
    projectIsActive &&
    hasProjectPermission(PROJECT_PERMISSION.TASK_CREATE) &&
    !isProjectClosed;
  const canReadTask = hasProjectPermission(PROJECT_PERMISSION.TASK_READ);
  const canReadModules = hasProjectPermission([
    PROJECT_PERMISSION.TASK_READ,
    PROJECT_PERMISSION.PROJECT_READ,
  ]);
  const canReadAnalytics = hasProjectPermission(PROJECT_PERMISSION.ANALYTICS_READ);

  const quickActions = [
    ...(canCreateTask
      ? [
          {
            id: 'act-create',
            type: 'action',
            title: 'Tạo thẻ công việc mới',
            subtitle: 'Mở cửa sổ tạo thẻ nhanh (phím tắt C)',
            badge: 'Action',
            icon: (
              <span className="w-5 h-5 rounded-md bg-[#3f76ff] text-white flex items-center justify-center text-xs font-bold shrink-0">
                +
              </span>
            ),
            run: () => {
              setIsCommandPaletteOpen(false);
              setIsCreateModalOpen(true);
            },
          },
        ]
      : []),
    ...(canReadTask
      ? [
          {
            id: 'act-kanban',
            type: 'nav',
            title: 'Đi tới Bảng Kanban',
            subtitle: 'Xem luồng công việc dạng thẻ kéo thả',
            badge: 'View',
            icon: (
              <span className="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center text-xs shrink-0">
                ⊞
              </span>
            ),
            run: () => {
              setIsCommandPaletteOpen(false);
              navigate('/projects/kanban');
            },
          },
          {
            id: 'act-list',
            type: 'nav',
            title: 'Đi tới Dạng bảng (List)',
            subtitle: 'Xem danh sách công việc dạng bảng chi tiết',
            badge: 'View',
            icon: (
              <span className="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center text-xs shrink-0">
                ☰
              </span>
            ),
            run: () => {
              setIsCommandPaletteOpen(false);
              navigate('/projects/list');
            },
          },
          {
            id: 'act-my',
            type: 'nav',
            title: 'Đi tới Việc của tôi',
            subtitle: 'Các công việc được giao riêng cho bạn',
            badge: 'Personal',
            icon: (
              <span className="w-5 h-5 rounded-md bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-xs shrink-0">
                👤
              </span>
            ),
            run: () => {
              setIsCommandPaletteOpen(false);
              navigate(MY_TASKS_PATH);
            },
          },
          {
            id: 'act-cycles',
            type: 'nav',
            title: 'Đi tới Chu kỳ phát triển (Cycles)',
            subtitle: 'Quản lý sprints và tiến độ chu kỳ',
            badge: 'Agile',
            icon: (
              <span className="w-5 h-5 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xs shrink-0">
                ⏱
              </span>
            ),
            run: () => {
              setIsCommandPaletteOpen(false);
              navigate('/projects/cycles');
            },
          },
        ]
      : []),
    ...(canReadModules
      ? [
          {
            id: 'act-modules',
            type: 'nav',
            title: 'Đi tới Phân hệ tính năng (Modules)',
            subtitle: 'Quản lý epics và phân hệ dự án',
            badge: 'Agile',
            icon: (
              <span className="w-5 h-5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs shrink-0">
                ❖
              </span>
            ),
            run: () => {
              setIsCommandPaletteOpen(false);
              navigate('/projects/modules');
            },
          },
        ]
      : []),
    ...(canReadAnalytics
      ? [
          {
            id: 'act-analytics',
            type: 'nav',
            title: 'Đi tới Báo cáo & Phân tích',
            subtitle: 'Biểu đồ tiến độ và khối lượng công việc',
            badge: 'Reports',
            icon: (
              <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs shrink-0">
                📊
              </span>
            ),
            run: () => {
              setIsCommandPaletteOpen(false);
              navigate('/projects/analytics');
            },
          },
        ]
      : []),
    {
      id: 'act-theme',
      type: 'action',
      title: isDark ? 'Chuyển sang Giao diện Sáng' : 'Chuyển sang Giao diện Tối',
      subtitle: 'Thay đổi chế độ màu sắc giao diện',
      badge: 'Theme',
      icon: (
        <span className="w-5 h-5 rounded-md bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-400 flex items-center justify-center text-xs shrink-0">
          {isDark ? '☀️' : '🌙'}
        </span>
      ),
      run: () => {
        setThemeMode(isDark ? 'light' : 'dark');
        setIsCommandPaletteOpen(false);
      },
    },
  ];

  const matchedIssues = canReadTask
    ? issues
        .filter((issue) => {
          if (!query.trim()) return false;
          const q = query.toLowerCase();
          return (
            issue.title.toLowerCase().includes(q) ||
            issue.key.toLowerCase().includes(q) ||
            (issue.description && issue.description.toLowerCase().includes(q))
          );
        })
        .slice(0, 6)
    : [];

  const matchedActions = quickActions.filter((a) => {
    if (a.id === 'act-create' && !(canCreateTasks && projectIsActive)) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q);
  });

  const totalItems = [...matchedActions, ...matchedIssues];

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setIsCommandPaletteOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, totalItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + totalItems.length) % Math.max(1, totalItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = totalItems[selectedIndex];
      if (!selected) return;
      if (selected.run) {
        selected.run();
      } else {
        setIsCommandPaletteOpen(false);
        setActiveModalIssue(selected);
      }
    }
  };

  return (
    <div
      onClick={() => setIsCommandPaletteOpen(false)}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-20 px-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl rounded-xl border border-[#e2e8f0] bg-white shadow-2xl dark:border-[#1e293b] dark:bg-[#0c111d] overflow-hidden flex flex-col max-h-[75vh]"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#e2e8f0] dark:border-[#1e293b]">
          <svg className="w-4 h-4 text-[#64748b] dark:text-[#94a3b8] shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Gõ lệnh hoặc tìm kiếm công việc... (VD: Kanban, Sáng/Tối)"
            className="flex-1 bg-transparent text-sm text-[#0f172a] dark:text-[#f8fafc] placeholder-[#94a3b8] focus:outline-hidden"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded-sm bg-[#f1f5f9] dark:bg-[#1e293b] text-[#64748b] dark:text-[#94a3b8]">
            ESC
          </kbd>
        </div>

        <div className="overflow-y-auto p-2 space-y-4">
          {matchedActions.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
                Lệnh & Điều hướng nhanh
              </div>
              <div className="space-y-0.5">
                {matchedActions.map((action, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={action.id}
                      onClick={() => action.run()}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#3f76ff] text-white'
                          : 'hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e] text-[#0f172a] dark:text-[#f8fafc]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {action.icon}
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold truncate">
                            {action.title}
                          </span>
                          <span
                            className={`text-[11px] truncate ${
                              isSelected ? 'text-blue-100' : 'text-[#64748b] dark:text-[#94a3b8]'
                            }`}
                          >
                            {action.subtitle}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded-sm ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-[#f1f5f9] dark:bg-[#1e293b] text-[#64748b] dark:text-[#94a3b8]'
                        }`}
                      >
                        {action.badge}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {matchedIssues.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
                Thẻ công việc ({matchedIssues.length})
              </div>
              <div className="space-y-0.5">
                {matchedIssues.map((issue, idx) => {
                  const overallIndex = matchedActions.length + idx;
                  const isSelected = selectedIndex === overallIndex;
                  return (
                    <div
                      key={issue.id}
                      onClick={() => {
                        setIsCommandPaletteOpen(false);
                        setActiveModalIssue(issue);
                      }}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#3f76ff] text-white'
                          : 'hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e] text-[#0f172a] dark:text-[#f8fafc]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="shrink-0">
                          <PlaneStatusIcon columnId={issue.columnId} />
                        </span>
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-xs font-mono font-bold shrink-0 ${
                              isSelected ? 'text-white' : 'text-[#64748b] dark:text-[#94a3b8]'
                            }`}
                          >
                            {issue.key}
                          </span>
                          <span className="text-xs font-medium truncate">
                            {issue.title}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <PlanePriorityIcon priority={issue.priority} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {totalItems.length === 0 && (
            <div className="py-8 text-center text-xs text-[#64748b] dark:text-[#94a3b8]">
              Không tìm thấy lệnh hoặc thẻ nào phù hợp với &ldquo;{query}&rdquo;
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] flex items-center justify-between text-[11px] text-[#64748b] dark:text-[#94a3b8]">
          <div className="flex items-center gap-2">
            <span>Dùng phím <kbd className="font-mono bg-white dark:bg-[#1e293b] px-1 py-0.5 rounded border border-[#e2e8f0] dark:border-[#334155]">↑</kbd> <kbd className="font-mono bg-white dark:bg-[#1e293b] px-1 py-0.5 rounded border border-[#e2e8f0] dark:border-[#334155]">↓</kbd> để di chuyển</span>
            <span>•</span>
            <span><kbd className="font-mono bg-white dark:bg-[#1e293b] px-1 py-0.5 rounded border border-[#e2e8f0] dark:border-[#334155]">↵</kbd> để chọn</span>
          </div>
          <div>Plane Command Palette</div>
        </div>
      </div>
    </div>
  );
}

