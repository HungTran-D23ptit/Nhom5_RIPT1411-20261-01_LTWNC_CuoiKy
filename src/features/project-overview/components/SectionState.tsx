import type { ReactNode } from 'react';
import { Skeleton } from 'components/UI/Skeleton';

export function LoadingRows({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div role="status" aria-label={label} className="space-y-2">
      {Array.from({ length: count }, (_, index) => <Skeleton key={index} className="h-8 rounded-md" />)}
    </div>
  );
}

export function SectionState({ status, title, message, actions, onRetry }: {
  status: 'empty' | 'error';
  title?: string;
  message: string;
  actions?: ReactNode;
  onRetry?: () => void;
}) {
  if (status === 'error') {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
        <p>{message}</p>
        {onRetry && <button type="button" onClick={onRetry} className="cursor-pointer rounded-md border border-current px-2 py-1 text-xs font-semibold hover:underline">Thử lại</button>}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-dashed border-slate-300 px-4 py-7 text-center dark:border-slate-700">
      {title && <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h2>}
      <p className="text-sm text-slate-600 dark:text-slate-400">{message}</p>
      {actions && <div className="mt-3">{actions}</div>}
    </div>
  );
}
