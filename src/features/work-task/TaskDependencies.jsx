import { useEffect, useState } from 'react';
import { getProjectTaskListApi } from 'api/board.api';
import { getDependencies } from 'api/work';
import { kanbanErrorMessage } from 'src/features/kanban/errors';
import { unwrapData } from 'src/features/shared/types/api';

export const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800 dark:disabled:text-slate-300';
export const buttonClass = 'cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100 disabled:cursor-default disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800';
export const primaryClass = 'cursor-pointer rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-default disabled:opacity-50';

const states = { PENDING: 'Chưa xong', DONE: 'Đã xong', DELETED: 'Đã xóa', MISSING: 'Không tồn tại' };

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
    <div className="space-y-2">
      {detail?.version === version && detail?.error && <p className="text-xs text-slate-500">Chưa tải được tên công việc tiền đề.</p>}
      {!ids.length && <p className="text-sm text-slate-500">Chưa có công việc tiền đề.</p>}
      {ids.length > 0 && <ul className="space-y-1">
        {ids.map((id) => {
          const item = detail?.data?.prerequisites?.find(({ taskId: dependencyId }) => dependencyId === id);
          return <li key={id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm dark:bg-slate-800">
            <span className="min-w-0 break-words">{known[id] ?? item?.title ?? id}{item?.state && ` · ${states[item.state] ?? item.state}`}</span>
            {editable && <button type="button" className={buttonClass} disabled={disabled} onClick={() => toggle(id)} aria-label={`Bỏ tiền đề ${known[id] ?? item?.title ?? id}`}>Bỏ</button>}
          </li>;
        })}
      </ul>}
      {editable && <>
        <input className={inputClass} aria-label="Tìm công việc tiền đề" placeholder="Tìm tiền đề theo mã hoặc tên" disabled={disabled} maxLength={200} value={query}
          onChange={(event) => { setQuery(event.target.value); setPage(1); setSelected(''); }} />
        {current?.error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{kanbanErrorMessage(current.error)} <button type="button" className="underline" onClick={() => setAttempt(attempt + 1)}>Thử lại</button></p>}
        {!current && <p role="status" className="text-sm text-slate-500">Đang tìm công việc…</p>}
        {current && !current.error && <div className="flex flex-wrap gap-2">
          <select className={`${inputClass} min-w-40 flex-1`} value={selected} disabled={disabled || !candidates.length} aria-label="Công việc tiền đề" onChange={(event) => setSelected(event.target.value)}>
            <option value="">{candidates.length ? 'Chọn công việc' : 'Không có kết quả phù hợp'}</option>
            {candidates.map(({ id, code, title }) => <option key={id} value={id}>{[code, title].filter(Boolean).join(' · ') || id}</option>)}
          </select>
          <button type="button" className={buttonClass} disabled={disabled || !selected || ids.length >= 20} onClick={() => {
            const candidate = candidates.find(({ id }) => id === selected);
            if (!candidate) return;
            setKnown({ ...known, [selected]: candidate.title || selected });
            toggle(selected);
            setSelected('');
          }}>Thêm tiền đề</button>
          {page > 1 && <button type="button" className={buttonClass} disabled={disabled} onClick={() => { setPage(page - 1); setSelected(''); }}>Trang trước</button>}
          {page < current.meta?.totalPages && <button type="button" className={buttonClass} disabled={disabled} onClick={() => { setPage(page + 1); setSelected(''); }}>Trang sau</button>}
        </div>}
        {ids.length >= 20 && <p className="text-sm text-slate-500">Đã chọn tối đa 20 công việc tiền đề.</p>}
      </>}
    </div>
  );
}
