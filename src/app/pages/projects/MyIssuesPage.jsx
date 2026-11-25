import { useState } from 'react';
import { useProject } from './context/ProjectContext';
import { PlaneIssueCard } from './components/PlaneIssueCard';

export default function MyIssuesPage() {
  const { issues, currentUser } = useProject();
  const [tab, setTab] = useState('all');

  const myIssues = issues.filter((i) => i.assigneeId === currentUser.id);

  const displayedIssues = myIssues.filter((issue) => {
    if (tab === 'in_progress') {
      return issue.columnId === 'col-progress' || issue.columnId === 'col-todo';
    }
    if (tab === 'done') {
      return issue.columnId === 'col-done';
    }
    if (tab === 'overdue') {
      return (
        issue.dueDate &&
        new Date(issue.dueDate).getTime() < Date.now() &&
        issue.columnId !== 'col-done'
      );
    }
    return true;
  });

  return (
    <div className="h-full w-full overflow-auto p-4 lg:p-6 bg-[#f8fafc] dark:bg-[#0c111d] select-none">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          {currentUser.avatar && !currentUser.avatar.includes('unsplash') ? (
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="h-10 w-10 rounded-full object-cover ring-2 ring-[#3f76ff]"
            />
          ) : (
            <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-[#3b82f6] to-[#6366f1] text-white flex items-center justify-center font-bold text-sm uppercase shadow-xs ring-2 ring-[#3f76ff]">
              {(currentUser.name || currentUser.email || "U").trim()[0]}
            </div>
          )}
          <div>
            <h2 className="text-base font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              Việc của tôi ({currentUser.name})
            </h2>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
              Gộp tất cả các thẻ công việc được giao cho bạn trong toàn bộ workspace
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white p-1 text-xs font-medium dark:border-[#1e293b] dark:bg-[#131b2e]">
          <button
            onClick={() => setTab('all')}
            className={`rounded-md px-3 py-1.5 cursor-pointer transition-colors ${
              tab === 'all'
                ? 'bg-[#3f76ff] text-white'
                : 'text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:text-white'
            }`}
          >
            Tất cả ({myIssues.length})
          </button>
          <button
            onClick={() => setTab('in_progress')}
            className={`rounded-md px-3 py-1.5 cursor-pointer transition-colors ${
              tab === 'in_progress'
                ? 'bg-[#3f76ff] text-white'
                : 'text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:text-white'
            }`}
          >
            Đang làm
          </button>
          <button
            onClick={() => setTab('overdue')}
            className={`rounded-md px-3 py-1.5 cursor-pointer transition-colors ${
              tab === 'overdue'
                ? 'bg-[#ef4444] text-white'
                : 'text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:text-white'
            }`}
          >
            Quá hạn
          </button>
          <button
            onClick={() => setTab('done')}
            className={`rounded-md px-3 py-1.5 cursor-pointer transition-colors ${
              tab === 'done'
                ? 'bg-[#10b981] text-white'
                : 'text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:text-white'
            }`}
          >
            Đã xong
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {displayedIssues.map((issue) => (
          <PlaneIssueCard key={issue.id} issue={issue} />
        ))}

        {displayedIssues.length === 0 && (
          <div className="col-span-full rounded-lg border border-dashed border-[#cbd5e1] py-16 text-center dark:border-[#334155]">
            <p className="text-xs text-[#94a3b8]">Không có thẻ công việc nào trong danh mục này</p>
          </div>
        )}
      </div>
    </div>
  );
}
