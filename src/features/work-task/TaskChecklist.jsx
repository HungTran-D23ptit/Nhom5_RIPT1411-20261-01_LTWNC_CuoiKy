import { useCallback, useEffect, useId, useRef, useState } from 'react';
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
      setMessage(ambiguous ? 'Chưa xác nhận được lần lưu. Hãy kiểm tra checklist vừa tải lại.' : checklistError(error));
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
  return <section aria-labelledby={heading} className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
    <h3 id={heading} className="font-semibold">Checklist</h3>
    {loading && <p role="status" className="text-sm text-slate-500">Đang tải checklist…</p>}
    {loadError && <div className="space-y-2">
      <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{loadError}</p>
      <button type="button" className={buttonClass} disabled={busy} onClick={() => void load(true)}>Thử lại checklist</button>
    </div>}
    {message && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{message}</p>}
    {progress && (progress.total === 0 ? <p className="text-sm text-slate-500">Chưa có checklist</p> : <div className="space-y-1">
      <p className="text-sm font-medium">{progress.completed}/{progress.total} mục đã xong · {progress.percent}%</p>
      <progress aria-label="Tiến độ checklist" value={progress.percent} max={100} className="h-2 w-full accent-blue-600" />
      {progress.percent === 100 && <p className="text-sm text-slate-600 dark:text-slate-300">
        Checklist đã xong. Công việc vẫn cần được nghiệm thu theo quy trình.
      </p>}
    </div>)}
    {data?.items.length > 0 && <ul className="divide-y divide-slate-200 dark:divide-slate-700">
      {data.items.map((item) => <li key={item.id} className="space-y-2 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex min-w-0 items-center gap-2 text-sm">
            <input type="checkbox" checked={item.completed} disabled={!canEdit || locked} onChange={(event) => {
              const completed = event.target.checked;
              void mutate((version) => updateChecklistItemApi(projectId, taskId, item.id, { version, completed }));
            }} />
            <span className={item.completed ? 'break-words line-through' : 'break-words'}>{item.title}</span>
          </label>
          {canEdit && <div className="flex gap-2">
            <button type="button" className={buttonClass} disabled={locked} aria-label={`Sửa mục ${item.title}`}
              onClick={() => { setEdit({ id: item.id, title: item.title }); setRemove(null); setMessage(''); }}>Sửa</button>
            <button type="button" className={buttonClass} disabled={locked} aria-label={`Xóa mục ${item.title}`}
              onClick={() => { setRemove(item); setEdit(null); setMessage(''); }}>Xóa</button>
          </div>}
        </div>
        {canEdit && edit?.id === item.id && <form className="flex flex-wrap gap-2" onSubmit={(event) => {
          event.preventDefault();
          const nextTitle = edit.title.trim();
          if (!nextTitle || nextTitle.length > titleLimit) return;
          void mutate((version) => updateChecklistItemApi(projectId, taskId, item.id, { version, title: nextTitle }), () => setEdit(null));
        }}>
          <input aria-label="Tên mục checklist" className={`${inputClass} flex-1`} maxLength={titleLimit} value={edit.title}
            disabled={busy} onChange={(event) => setEdit({ id: item.id, title: event.target.value })} />
          <button type="submit" className={primaryClass} disabled={locked || !edit.title.trim()}>Lưu mục</button>
          <button type="button" className={buttonClass} disabled={busy} onClick={() => setEdit(null)}>Hủy</button>
        </form>}
        {canEdit && remove?.id === item.id && <div role="group" aria-label="Xác nhận xóa mục checklist" className="space-y-2 text-sm">
          <p>Xóa mục “{item.title}”?</p>
          <div className="flex gap-2">
            <button type="button" className={buttonClass} disabled={busy} onClick={() => setRemove(null)}>Hủy</button>
            <button type="button" className={buttonClass} disabled={locked} onClick={() => void mutate(
              (version) => deleteChecklistItemApi(projectId, taskId, item.id, version), () => setRemove(null),
            )}>Xác nhận xóa mục</button>
          </div>
        </div>}
      </li>)}
    </ul>}
    {canEdit && data && (data.progress.total >= maxItems ? <p className="text-sm text-slate-500">Công việc đã có tối đa 100 mục checklist.</p> :
      <form className="flex flex-wrap gap-2" onSubmit={(event) => {
        event.preventDefault();
        const nextTitle = title.trim();
        if (!nextTitle || nextTitle.length > titleLimit) return;
        void mutate((version) => createChecklistItemApi(projectId, taskId, { version, title: nextTitle }), () => setTitle(''), nextTitle);
      }}>
        <input className={`${inputClass} flex-1`} aria-label="Thêm mục checklist" placeholder="Thêm mục checklist" maxLength={titleLimit}
          value={title} disabled={busy} onChange={(event) => setTitle(event.target.value)} />
        <button type="submit" className={primaryClass} disabled={locked || !title.trim()}>Thêm mục</button>
      </form>)}
    {busy && writing.current && <p role="status" className="text-sm text-slate-500">Đang lưu checklist…</p>}
  </section>;
}
