import { memo } from 'react';
import type { PageMeta } from '../types/api';

export interface PagerProps {
  meta: PageMeta;
  page: number;
  onChange: (page: number) => void;
  disabled?: boolean;
}

function PagerImpl({ meta, page, onChange, disabled = false }: PagerProps) {
  const totalPages = Math.max(meta.totalPages, 1);
  const from = meta.total === 0 ? 0 : (page - 1) * meta.limit + 1;
  const to = Math.min(page * meta.limit, meta.total);
  const btn =
    'rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800';
  return (
    <nav className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500" aria-label="Phân trang">
      <span>
        {from}–{to} / {meta.total}
      </span>
      <div className="flex items-center gap-1.5">
        <button type="button" className={btn} disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>
          Trước
        </button>
        <span aria-current="page" className="px-1 font-medium text-slate-700 dark:text-slate-200">
          Trang {page}/{totalPages}
        </span>
        <button type="button" className={btn} disabled={disabled || page >= totalPages} onClick={() => onChange(page + 1)}>
          Sau
        </button>
      </div>
    </nav>
  );
}

export const Pager = memo(PagerImpl);
