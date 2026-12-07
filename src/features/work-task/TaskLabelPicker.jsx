import { useState } from 'react';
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
    <legend className="text-sm font-medium">Nhãn</legend>
    {status === 'loading' && <p role="status" className="text-sm text-slate-500">Đang tải nhãn…</p>}
    {status === 'error' && <div className="flex flex-wrap items-center gap-2 text-sm">
      <p role="alert">{kanbanErrorMessage(error, 'Bạn không có quyền xem danh mục nhãn.')}</p>
      <button type="button" className={buttonClass} onClick={() => void onRetry()}>Thử lại danh mục nhãn</button>
    </div>}
    {status === 'ready' && !labels.length && <p className="text-sm text-slate-500">Dự án chưa có nhãn để chọn.</p>}
    {labels.length > 0 && <>
      <input type="search" className={inputClass} aria-label="Tìm nhãn" placeholder="Tìm nhãn theo tên"
        value={search} onChange={(event) => setSearch(event.target.value)} />
      {status === 'ready' && !matches.length && <p className="text-sm text-slate-500">Không tìm thấy nhãn phù hợp.</p>}
      <div className="flex max-h-40 flex-wrap gap-2 overflow-auto">
        {matches.map((label) => {
          const checked = selected.includes(label.id);
          return <label key={label.id} className="flex items-center gap-1.5 rounded-md border border-slate-200 px-2 py-1 text-sm dark:border-slate-700">
            <input type="checkbox" checked={checked} disabled={!canSelect || (!checked && selected.length >= taskLabelLimit)}
              onChange={(event) => onChange(event.target.checked ? [...selected, label.id] : selected.filter((id) => id !== label.id))} />
            <span className="size-2 rounded-full" style={{ backgroundColor: label.color }} />{label.name}
          </label>;
        })}
      </div>
    </>}
    {selected.length >= taskLabelLimit && <p className="text-sm text-slate-500">Mỗi công việc có tối đa 100 nhãn.</p>}
    {status !== 'ready' && selected.length > 0 && <p className="text-sm text-slate-500">Đang giữ {selected.length} nhãn đã chọn.</p>}
    {unavailable.length > 0 && <div className="flex flex-wrap items-center gap-2 text-sm">
      <p role="alert">Có {unavailable.length} nhãn đã chọn không còn trong danh mục.</p>
      <button type="button" className={buttonClass} disabled={!canSelect}
        onClick={() => onChange(selected.filter((id) => !unavailable.includes(id)))}>Bỏ nhãn không còn</button>
    </div>}
  </fieldset>;
}
