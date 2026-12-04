import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { memo, type Dispatch } from 'react';
import { useEvidenceProject } from '../context';
import { EVIDENCE_STATUSES, EVIDENCE_TYPES, type EvidenceFilterState } from '../types';
import { STATUS_LABELS, TYPE_LABELS, countActiveFilters, dateRangeError, type FilterAction } from '../utils';

export interface EvidenceFiltersProps {
  value: EvidenceFilterState;
  dispatch: Dispatch<FilterAction>;
}

const field =
  'h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-200';

function EvidenceFiltersImpl({ value, dispatch }: EvidenceFiltersProps) {
  const { tasks, requirements, role } = useEvidenceProject();
  const active = countActiveFilters(value);
  const rangeInvalid = dateRangeError(value) !== null;
  const set = (name: Exclude<keyof EvidenceFilterState, 'mine'>) => (event: { target: { value: string } }) =>
    dispatch({ type: 'set', field: name, value: event.target.value });

  return (
    <section aria-label="Bộ lọc minh chứng" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">Tìm theo tên hoặc mã</span>
          <MagnifyingGlassIcon className="pointer-events-none absolute left-2 top-2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={value.search}
            onChange={set('search')}
            placeholder="Tìm theo tên, mô tả hoặc mã EV-…"
            className={`${field} w-full pl-7`}
          />
        </label>
        <select aria-label="Trạng thái" value={value.status} onChange={set('status')} className={field}>
          <option value="">Mọi trạng thái</option>
          {EVIDENCE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select aria-label="Loại" value={value.type} onChange={set('type')} className={field}>
          <option value="">Mọi loại</option>
          {EVIDENCE_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        <select aria-label="Task" value={value.taskId} onChange={set('taskId')} className={`${field} max-w-[200px]`}>
          <option value="">Mọi task</option>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {[t.code, t.title].filter(Boolean).join(' · ')}
            </option>
          ))}
        </select>
        <select
          aria-label="Yêu cầu"
          value={value.requirementId}
          onChange={set('requirementId')}
          className={`${field} max-w-[200px]`}
        >
          <option value="">Mọi yêu cầu</option>
          {requirements.map((r) => (
            <option key={r.id} value={r.id}>
              {r.code} · {r.title}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
        <label className="flex items-center gap-1">
          Từ
          <input type="date" aria-label="Từ ngày" value={value.createdFrom} onChange={set('createdFrom')} className={field} />
        </label>
        <label className="flex items-center gap-1">
          Đến
          <input type="date" aria-label="Đến ngày" value={value.createdTo} onChange={set('createdTo')} className={field} />
        </label>
        {role !== 'VIEWER' && (
          <label className="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={value.mine} onChange={() => dispatch({ type: 'toggleMine' })} />
            Chỉ minh chứng của tôi
          </label>
        )}
        {active > 0 && (
          <button
            type="button"
            onClick={() => dispatch({ type: 'reset' })}
            className="rounded px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
          >
            Xóa bộ lọc ({active})
          </button>
        )}
        {rangeInvalid && (
          <span role="alert" className="text-rose-600">
            Ngày bắt đầu phải trước hoặc bằng ngày kết thúc
          </span>
        )}
      </div>
    </section>
  );
}

export const EvidenceFilters = memo(EvidenceFiltersImpl);
