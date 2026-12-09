import { ExclamationTriangleIcon, ViewColumnsIcon } from '@heroicons/react/24/outline';
import { Skeleton } from 'components/UI/Skeleton';

export function KanbanBoardSkeleton() {
  return (
    <div role="status" aria-label="Đang tải bảng Kanban" className="flex gap-4 overflow-hidden p-4 lg:p-6">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="w-80 shrink-0 space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <Skeleton className="h-6 w-40 rounded-md" />
          {Array.from({ length: 3 }, (_, row) => <Skeleton key={row} className="h-24 rounded-xl" />)}
        </div>
      ))}
    </div>
  );
}

export function KanbanStateView({ title, message, actionLabel, onAction, isError }) {
  const Icon = isError ? ExclamationTriangleIcon : ViewColumnsIcon;
  return (
    <div className="grid h-full min-h-64 place-items-center p-6">
      <div role={isError ? 'alert' : undefined} className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-7 text-center dark:border-slate-800 dark:bg-[#131b2e]">
        <Icon aria-hidden="true" className="mx-auto mb-3 size-7 text-slate-500 dark:text-slate-400" />
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{message}</p>
        <button type="button" onClick={onAction} className="mt-5 cursor-pointer rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
