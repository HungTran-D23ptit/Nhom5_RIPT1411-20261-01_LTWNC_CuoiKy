import { useState } from 'react';
import { CheckIcon, MagnifyingGlassIcon } from '@heroicons/react/20/solid';
import { kanbanErrorMessage } from 'src/features/kanban/errors';
import { normalizeLabelName } from './useProjectLabels';
import { buttonClass, inputClass } from './TaskDependencies';

export const taskLabelLimit = 100;

export function TaskLabelPicker({ labels, selected, unavailable, status, error, disabled, onChange, onRetry }) {
  const [search, setSearch] = useState('');
  const query = normalizeLabelName(search);
  const matches = labels.filter((label) => normalizeLabelName(label.name).includes(query));
  const canSelect = !disabled && status === 'ready';
  return <fieldset className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <legend className="text-xs font-medium text-slate-600 dark:text-slate-300">Nhãn</legend>
      {selected.length > 0 && <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">Đã chọn {selected.length}</span>}
    </div>
    {status === 'loading' && <p role="status" className="text-xs text-slate-500">Đang tải nhãn…</p>}
    {status === 'error' && <div className="flex flex-wrap items-center gap-2 text-xs">
      <p role="alert" className="text-rose-600 dark:text-rose-400">{kanbanErrorMessage(error, 'Bạn không có quyền xem danh mục nhãn.')}</p>
      <button type="button" className={buttonClass} onClick={() => void onRetry()}>Thử lại danh mục nhãn</button>
    </div>}
    {status === 'ready' && !labels.length && <p className="text-xs text-slate-400 dark:text-slate-500">Dự án chưa có nhãn để chọn.</p>}
    {labels.length > 0 && <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-900/40">
      <div className="relative">
        <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
        <input type="search" className={`${inputClass} pl-8 py-1.5 text-xs`} aria-label="Tìm nhãn" placeholder="Tìm nhãn theo tên..."
          value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      {status === 'ready' && !matches.length && <p className="text-xs text-slate-500">Không tìm thấy nhãn phù hợp.</p>}
      <div className="flex max-h-36 flex-wrap gap-1.5 overflow-auto">
        {matches.map((label) => {
          const checked = selected.includes(label.id);
          const itemDisabled = !canSelect || (!checked && selected.length >= taskLabelLimit);
          return <label key={label.id} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all select-none ${
            itemDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
          } ${
            checked
              ? 'border-blue-500 bg-blue-50 text-blue-700 ring-1 ring-blue-500/20 dark:border-blue-500/70 dark:bg-blue-500/15 dark:text-blue-200'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600'
          }`}>
            <input type="checkbox" className="sr-only" checked={checked} disabled={itemDisabled}
              onChange={(event) => onChange(event.target.checked ? [...selected, label.id] : selected.filter((id) => id !== label.id))} />
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: label.color }} aria-hidden="true" />
            <span>{label.name}</span>
            {checked && <CheckIcon className="size-3.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />}
          </label>;
        })}
      </div>
    </div>}
    {selected.length >= taskLabelLimit && <p className="text-xs text-slate-500">Mỗi công việc có tối đa 100 nhãn.</p>}
    {status !== 'ready' && selected.length > 0 && <p className="text-xs text-slate-500">Đang giữ {selected.length} nhãn đã chọn.</p>}
    {unavailable.length > 0 && <div className="flex flex-wrap items-center gap-2 text-xs">
      <p role="alert" className="text-amber-700 dark:text-amber-300">Có {unavailable.length} nhãn đã chọn không còn trong danh mục.</p>
      <button type="button" className={buttonClass} disabled={!canSelect}
        onClick={() => onChange(selected.filter((id) => !unavailable.includes(id)))}>Bỏ nhãn không còn</button>
    </div>}
  </fieldset>;
}
