import { useEffect, useState } from 'react';
import { MagnifyingGlassIcon, PlusIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { getProjectTaskListApi } from 'api/board.api';
import { getDependencies } from 'api/work';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { kanbanErrorMessage } from 'src/features/kanban/errors';
import { unwrapData } from 'src/features/shared/types/api';

export const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-[#0f172a] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400 dark:disabled:bg-slate-900/60 dark:disabled:text-slate-400';
export const buttonClass = 'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
export const primaryClass = 'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50';

const states = { PENDING: 'Chưa xong', DONE: 'Đã xong', DELETED: 'Đã xóa', MISSING: 'Không tồn tại' };
const stateTone = {
  PENDING: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  DONE: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  DELETED: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  MISSING: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

export function TaskDependencies({ projectId, taskId, version, ids, onChange, disabled }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState(null);
  const [detail, setDetail] = useState(null);
  const [known, setKnown] = useState({});
  const editable = Boolean(onChange);
  const key = `${query}:${page}:${attempt}`;
  const current = result?.key === key ? result : null;

  useEffect(() => {
    if (!taskId) return;
    const controller = new AbortController();
    getDependencies(projectId, taskId, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setDetail({ version, data: unwrapData(data) });
    }).catch((error) => {
      if (!controller.signal.aborted) setDetail({ version, error });
    });
    return () => controller.abort();
  }, [projectId, taskId, version]);

  useEffect(() => {
    if (!editable) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getProjectTaskListApi(projectId, { q: query.trim() || undefined, page, limit: 20 }, { signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted) setResult({ key, ...unwrapData(data) });
        }).catch((error) => {
          if (!controller.signal.aborted) setResult({ key, error });
        });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [editable, key, page, projectId, query]);

  const candidates = current?.items?.filter(({ id }) => id !== taskId && !ids.includes(id)) ?? [];
  const toggle = (id) => onChange(ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]);

  return (
    <div className="space-y-2.5">
      {detail?.version === version && detail?.error && <p className="text-xs text-slate-500">Chưa tải được tên công việc tiền đề.</p>}
      {!ids.length && <p className="text-xs text-slate-400 dark:text-slate-500">Chưa có công việc tiền đề.</p>}
      {ids.length > 0 && <ul className="space-y-1.5">
        {ids.map((id) => {
          const item = detail?.data?.prerequisites?.find(({ taskId: dependencyId }) => dependencyId === id);
          const title = known[id] ?? item?.title ?? id;
          return <li key={id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900/80">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="min-w-0 break-words font-medium text-slate-700 dark:text-slate-200">{title}</span>
              {item?.state && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${stateTone[item.state] ?? stateTone.MISSING}`}>
                {states[item.state] ?? item.state}
              </span>}
            </div>
            {editable && <button type="button" className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 dark:hover:bg-rose-500/10 dark:hover:text-rose-400" disabled={disabled} onClick={() => toggle(id)} aria-label={`Bỏ tiền đề ${title}`}>
              <XMarkIcon className="size-3.5" />
            </button>}
          </li>;
        })}
      </ul>}
      {editable && <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="relative">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
          <input className={`${inputClass} pl-8 py-1.5 text-xs`} aria-label="Tìm công việc tiền đề" placeholder="Tìm tiền đề theo mã hoặc tên..." disabled={disabled} maxLength={200} value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(1); setSelected(''); }} />
        </div>
        {current?.error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{kanbanErrorMessage(current.error)} <button type="button" className="underline" onClick={() => setAttempt(attempt + 1)}>Thử lại</button></p>}
        {!current && <p role="status" className="text-xs text-slate-500">Đang tìm công việc…</p>}
        {current && !current.error && <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-40 flex-1">
            <PlaneDropdown
              ariaLabel="Công việc tiền đề"
              value={selected}
              onChange={setSelected}
              variant="select"
              showSearch={false}
              disabled={disabled || !candidates.length}
              placeholder={candidates.length ? 'Chọn công việc tiền đề' : 'Không có kết quả phù hợp'}
              dropdownWidth="w-full"
              triggerClassName="h-8 py-1 rounded-lg"
              options={[
                { value: '', label: candidates.length ? 'Chọn công việc tiền đề' : 'Không có kết quả phù hợp' },
                ...candidates.map(({ id, code, title }) => ({
                  value: id,
                  label: [code, title].filter(Boolean).join(' · ') || id,
                })),
              ]}
            />
          </div>
          <button type="button" className={`${buttonClass} h-8`} disabled={disabled || !selected || ids.length >= 20} onClick={() => {
            const candidate = candidates.find(({ id }) => id === selected);
            if (!candidate) return;
            setKnown({ ...known, [selected]: candidate.title || selected });
            toggle(selected);
            setSelected('');
          }}><PlusIcon className="size-3.5" /> Thêm tiền đề</button>
          {page > 1 && <button type="button" className={`${buttonClass} h-8`} disabled={disabled} onClick={() => { setPage(page - 1); setSelected(''); }}>Trang trước</button>}
          {page < current.meta?.totalPages && <button type="button" className={`${buttonClass} h-8`} disabled={disabled} onClick={() => { setPage(page + 1); setSelected(''); }}>Trang sau</button>}
        </div>}
        {ids.length >= 20 && <p className="text-xs text-slate-500">Đã chọn tối đa 20 công việc tiền đề.</p>}
      </div>}
    </div>
  );
}
