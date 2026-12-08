import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { createChecklistItemApi, deleteChecklistItemApi, getTaskChecklistApi, updateChecklistItemApi } from 'api/board.api';
import { errorCode, errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { unwrapData } from 'src/features/shared/types/api';
import { readTask } from './taskRequests';
import { buttonClass, inputClass, primaryClass } from './TaskDependencies';

const maxItems = 100;
const titleLimit = 200;

function checklistData(response) {
  const value = unwrapData(response.data);
  if (!Array.isArray(value?.items) || !Number.isSafeInteger(value?.version) || value.version < 1 ||
      !['completed', 'total', 'percent'].every((key) => Number.isSafeInteger(value.progress?.[key]))) {
    throw new Error('Không đọc được dữ liệu checklist.');
  }
  return value;
}

function checklistError(error) {
  switch (errorCode(error)) {
    case 'CHECKLIST_LIMIT_REACHED': return 'Công việc đã có tối đa 100 mục checklist.';
    case 'TASK_VERSION_CONFLICT': return 'Công việc vừa thay đổi. Hãy kiểm tra checklist mới trước khi lưu lại.';
    case 'TASK_STATE_CONFLICT': return 'Chỉ có thể chỉnh sửa checklist khi công việc đang Cần làm hoặc Đang làm.';
    default:
      if (errorStatus(error) === 404) return 'Công việc hoặc mục checklist không còn tồn tại.';
      return kanbanErrorMessage(error, 'Bạn không có quyền chỉnh sửa checklist của công việc này.');
  }
}

export function TaskChecklist({ projectId, task, canEdit, busy, disabled, onBusyChange, onLatest, onSnapshot, onAccessChanged, onMissing }) {
  const { id: taskId } = task;
  const heading = useId();
  const readRequest = useRef(null);
  const mounted = useRef(false);
  const writing = useRef(false);
  const unconfirmedAdd = useRef(null);
  const snapshot = useRef(null);
  const current = useRef(null);
  current.current = { task, onLatest, onSnapshot, onMissing };
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');
  const [title, setTitle] = useState('');
  const [edit, setEdit] = useState(null);
  const [remove, setRemove] = useState(null);

  const load = useCallback(async (reconcile = false) => {
    readRequest.current?.abort();
    const controller = new AbortController();
    readRequest.current = controller;
    const options = { signal: controller.signal };
    const read = async () => checklistData(await getTaskChecklistApi(projectId, taskId, options));
    setLoading(true);
    setLoadError('');
    try {
      let checklist = await read();
      let latest = current.current.task;
      if (reconcile || checklist.version !== latest.version) {
        latest = await readTask(projectId, taskId, controller.signal);
        if (checklist.version !== latest.version) checklist = await read();
        if (checklist.version !== latest.version) throw new Error('Công việc đang thay đổi. Hãy tải lại checklist.');
      }
      if (controller.signal.aborted) return null;
      snapshot.current = checklist;
      setData(checklist);
      const unresolved = unconfirmedAdd.current;
      if (unresolved) {
        if (checklist.items.some((item) => item.title === unresolved.title && !unresolved.ids.includes(item.id))) {
          setTitle((value) => value.trim() === unresolved.title ? '' : value);
        }
        unconfirmedAdd.current = null;
      }
      setEdit((value) => checklist.items.some(({ id }) => id === value?.id) ? value : null);
      setRemove((value) => checklist.items.some(({ id }) => id === value?.id) ? value : null);
      current.current.onSnapshot(checklist);
      if (latest.version !== current.current.task.version) current.current.onLatest(latest);
      return checklist;
    } catch (error) {
      if (!controller.signal.aborted) {
        setLoadError(checklistError(error));
        if (errorStatus(error) === 404) current.current.onMissing();
      }
      return null;
    } finally {
      if (readRequest.current === controller) {
        readRequest.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
  }, [projectId, taskId]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; readRequest.current?.abort(); readRequest.current = null; };
  }, []);

  useEffect(() => {
    if (snapshot.current?.version !== task.version && !writing.current) void load();
  }, [load, task.version]);

  const locked = busy || disabled || loading || Boolean(loadError) || data?.version !== task.version;
  const mutate = async (send, onSaved, addedTitle) => {
    if (locked || !canEdit || !snapshot.current || writing.current) return;
    const before = snapshot.current;
    writing.current = true;
    onBusyChange(true);
    setMessage('');
    try {
      const next = checklistData(await send(before.version));
      if (!mounted.current) return;
      snapshot.current = next;
      setData(next);
      onSnapshot(next, true);
      onSaved?.();
    } catch (error) {
      if (!mounted.current) return;
      const code = errorCode(error);
      const status = errorStatus(error);
      const ambiguous = !status || status === 408 || status >= 500;
      const msg = ambiguous ? 'Chưa xác nhận được lần lưu. Hãy kiểm tra checklist vừa tải lại.' : checklistError(error);
      setMessage(msg);
      toast.error(msg);
      if (status === 403 || code === 'PROJECT_NOT_ACTIVE') onAccessChanged();
      if (ambiguous && addedTitle) unconfirmedAdd.current = { title: addedTitle, ids: before.items.map(({ id }) => id) };
      if (ambiguous || status === 403 || status === 404 || status === 409) {
        await load(true);
      }
    } finally {
      writing.current = false;
      if (mounted.current) onBusyChange(false);
    }
  };

  const progress = data?.progress;
  return <section aria-labelledby={heading} className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
    <div className="flex items-center justify-between gap-2">
      <h3 id={heading} className="text-sm font-semibold text-slate-800 dark:text-slate-100">Checklist</h3>
      {progress && progress.total > 0 && (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {progress.completed}/{progress.total} mục đã xong · {progress.percent}%
        </span>
      )}
    </div>
    {loading && <p role="status" className="text-xs text-slate-500">Đang tải checklist…</p>}
    {loadError && <div className="space-y-2">
      <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{loadError}</p>
      <button type="button" className={buttonClass} disabled={busy} onClick={() => void load(true)}>Thử lại checklist</button>
    </div>}
    {message && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{message}</p>}
    {progress && (progress.total === 0 ? <p className="text-xs text-slate-400 dark:text-slate-500">Chưa có checklist</p> : <div className="space-y-1.5">
      <progress aria-label="Tiến độ checklist" value={progress.percent} max={100} className="h-1.5 w-full overflow-hidden rounded-full accent-blue-600" />
      {progress.percent === 100 && <p className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
        Checklist đã xong. Công việc vẫn cần được nghiệm thu theo quy trình.
      </p>}
    </div>)}
    {data?.items.length > 0 && <ul className="space-y-1.5">
      {data.items.map((item) => <li key={item.id} className="space-y-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-4 rounded border-slate-300 text-blue-600 accent-blue-600 focus:ring-blue-500/30" checked={item.completed} disabled={!canEdit || locked} onChange={(event) => {
              const completed = event.target.checked;
              void mutate((version) => updateChecklistItemApi(projectId, taskId, item.id, { version, completed }));
            }} />
            <span className={item.completed ? 'break-words text-slate-400 line-through dark:text-slate-500' : 'break-words text-slate-800 dark:text-slate-100'}>{item.title}</span>
          </label>
          {canEdit && <div className="flex shrink-0 gap-1.5">
            <button type="button" className={`${buttonClass} px-2 py-1 text-[11px]`} disabled={locked} aria-label={`Sửa mục ${item.title}`}
              onClick={() => { setEdit({ id: item.id, title: item.title }); setRemove(null); setMessage(''); }}>Sửa</button>
            <button type="button" className={`${buttonClass} px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10`} disabled={locked} aria-label={`Xóa mục ${item.title}`}
              onClick={() => { setRemove(item); setEdit(null); setMessage(''); }}>Xóa</button>
          </div>}
        </div>
        {canEdit && edit?.id === item.id && <form className="flex flex-wrap gap-2 pt-1" onSubmit={(event) => {
          event.preventDefault();
          const nextTitle = edit.title.trim();
          if (!nextTitle || nextTitle.length > titleLimit) return;
          void mutate((version) => updateChecklistItemApi(projectId, taskId, item.id, { version, title: nextTitle }), () => setEdit(null));
        }}>
          <input aria-label="Tên mục checklist" className={`${inputClass} flex-1 py-1.5 text-xs`} maxLength={titleLimit} value={edit.title}
            disabled={busy} onChange={(event) => setEdit({ id: item.id, title: event.target.value })} />
          <button type="submit" className={primaryClass} disabled={locked || !edit.title.trim()}>Lưu mục</button>
          <button type="button" className={buttonClass} disabled={busy} onClick={() => setEdit(null)}>Hủy</button>
        </form>}
        {canEdit && remove?.id === item.id && <div role="group" aria-label="Xác nhận xóa mục checklist" className="space-y-2 rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 text-xs text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          <p>Xóa mục “{item.title}”?</p>
          <div className="flex gap-2">
            <button type="button" className={buttonClass} disabled={busy} onClick={() => setRemove(null)}>Hủy</button>
            <button type="button" className={`${buttonClass} border-rose-300 bg-rose-600 text-white hover:bg-rose-700 dark:border-rose-600`} disabled={locked} onClick={() => void mutate(
              (version) => deleteChecklistItemApi(projectId, taskId, item.id, version), () => setRemove(null),
            )}>Xác nhận xóa mục</button>
          </div>
        </div>}
      </li>)}
    </ul>}
    {canEdit && data && (data.progress.total >= maxItems ? <p className="text-xs text-slate-500">Công việc đã có tối đa 100 mục checklist.</p> :
      <form className="flex flex-wrap gap-2" onSubmit={(event) => {
        event.preventDefault();
        const nextTitle = title.trim();
        if (!nextTitle || nextTitle.length > titleLimit) return;
        void mutate((version) => createChecklistItemApi(projectId, taskId, { version, title: nextTitle }), () => setTitle(''), nextTitle);
      }}>
        <input className={`${inputClass} flex-1 py-1.5 text-xs`} aria-label="Thêm mục checklist" placeholder="Thêm mục checklist mới..." maxLength={titleLimit}
          value={title} disabled={busy} onChange={(event) => setTitle(event.target.value)} />
        <button type="submit" className={primaryClass} disabled={locked || !title.trim()}>Thêm mục</button>
      </form>)}
    {busy && writing.current && <p role="status" className="text-xs text-slate-500">Đang lưu checklist…</p>}
  </section>;
}
