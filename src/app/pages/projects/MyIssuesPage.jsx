import { useState } from 'react';
import { daysUntilDue } from 'src/features/kanban/constants';
import { kanbanErrorMessage } from 'src/features/kanban/errors';
import { useProject } from './context/ProjectContext';
import { PlaneIssueCard } from './components/PlaneIssueCard';
import PlaneAvatar from './components/PlaneAvatar';

export default function MyIssuesPage() {
  const { issues, currentUser, taskRowsLoading, taskRowsError, retryTaskRows } = useProject();
  const [tab, setTab] = useState('all');

  const isDone = (issue) => issue.status === 'DONE';
  const isActive = (issue) => ['TODO', 'IN_PROGRESS', 'REVIEW'].includes(issue.status);
  const myIssues = currentUser.id
    ? issues.filter((issue) => (issue.assigneeIds ?? [issue.assigneeId]).includes(currentUser.id))
    : [];

  const displayedIssues = myIssues.filter((issue) => {
    if (tab === 'in_progress') {
      return isActive(issue);
    }
    if (tab === 'done') {
      return isDone(issue);
    }
    if (tab === 'overdue') {
      return (
        issue.dueDate &&
        daysUntilDue(issue.dueDate) < 0 &&
        !isDone(issue)
      );
    }
    return true;
  });

  return (
    <div className="h-full w-full overflow-auto p-4 lg:p-6 bg-[#f8fafc] dark:bg-[#0c111d] select-none">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <PlaneAvatar
            user={currentUser}
            size="h-10 w-10"
            textSize="text-sm"
          />
          <div>
            <h2 className="text-base font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              Việc của tôi ({currentUser.name})
            </h2>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
              Các công việc được giao cho bạn trong dự án đang chọn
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

      {taskRowsLoading && <p role="status" className="mb-3 text-xs text-slate-500">Đang tải công việc của bạn…</p>}
      {taskRowsError && <p role="alert" className="mb-3 text-xs text-red-600 dark:text-red-400">
        {kanbanErrorMessage(taskRowsError)} <button type="button" className="cursor-pointer font-medium underline" onClick={retryTaskRows}>Thử lại</button>
      </p>}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {displayedIssues.map((issue) => (
          <PlaneIssueCard key={issue.id} issue={issue} />
        ))}

        {displayedIssues.length === 0 && !taskRowsLoading && !taskRowsError && (
          <div className="col-span-full rounded-lg border border-dashed border-[#cbd5e1] py-16 text-center dark:border-[#334155]">
            <p className="text-xs text-[#94a3b8]">Không có thẻ công việc nào trong danh mục này</p>
          </div>
        )}
      </div>
    </div>
  );
}
