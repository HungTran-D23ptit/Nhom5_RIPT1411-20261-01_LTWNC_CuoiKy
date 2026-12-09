import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { errorStatus } from 'src/features/kanban/errors';
import { buttonClass } from './TaskDependencies';
import { TaskActionError } from './TaskActionError';
import { isUnconfirmedTaskWrite, needsNewTaskVersion, taskAccessChanged } from './taskActionErrors';
import { deleteTask, readLatestTaskHistory, readTask } from './taskRequests';

const canSend = (entry) => Boolean(entry.task && !entry.requiresCheck);
const describe = (task) => [task.code ?? task.key, task.title].filter(Boolean).join(' · ') || task.id;

async function loadEntry(projectId, subject, signal) {
  try {
    return { subject, task: await readTask(projectId, subject.id, signal) };
  } catch (error) {
    return { subject, error };
  }
}

export function TaskDeleteDialog({ request, disabled, issues, onClose, onRemoved, onRefresh, onAccessChanged }) {
  const { projectId, subjects, hasDetails, isCurrent } = request;
  const [entries, setEntries] = useState(() => subjects.map((subject) => ({ subject, task: hasDetails ? subject : null })));
  const [loading, setLoading] = useState(!hasDetails);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [removedCount, setRemovedCount] = useState(0);
  const pending = useRef(false);
  const mounted = useRef(false);
  const canContinue = useRef(!disabled);
  canContinue.current = !disabled;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (hasDetails) return;
    const controller = new AbortController();
    async function loadSubjects() {
      const loaded = [];
      for (let i = 0; i < subjects.length && !controller.signal.aborted; i += 8) {
        loaded.push(...await Promise.all(subjects.slice(i, i + 8).map((subject) => loadEntry(projectId, subject, controller.signal))));
      }
      if (controller.signal.aborted || !isCurrent()) return;
      setEntries(loaded);
      setLoading(false);
      if (loaded.some(({ error }) => error && taskAccessChanged(error))) onAccessChanged();
    }
    void loadSubjects();
    return () => controller.abort();
  }, [hasDetails, isCurrent, onAccessChanged, projectId, subjects]);

  const close = () => { if (!pending.current) onClose(); };
  const inScope = () => mounted.current && isCurrent();
  const hasUnconfirmed = entries.some((entry) => entry.unconfirmed);

  const run = async (work) => {
    if (pending.current || !inScope()) return;
    pending.current = true;
    setBusy(true);
    try { await work(); }
    finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const check = (entry) => run(async () => {
    const updated = await loadEntry(projectId, entry.subject);
    if (!inScope()) return;
    if (errorStatus(updated.error) === 404) {
      if (entry.unconfirmed) {
        const history = await readLatestTaskHistory(projectId, entry.subject.id).catch(() => null);
        if (!inScope()) return;
        if (history?.action === 'DELETED') {
          const id = entry.subject.id;
          const remaining = entries.filter(({ subject }) => subject.id !== id);
          setEntries(remaining);
          setRemovedCount((count) => count + 1);
          onRemoved([id]);
          if (!remaining.length) onClose();
          return;
        }
      }
      onRefresh();
    }
    if (updated.error && taskAccessChanged(updated.error)) onAccessChanged();
    setEntries((current) => current.map((row) => row.subject.id === entry.subject.id
      ? { ...updated, unconfirmed: Boolean(updated.error && entry.unconfirmed) }
      : row));
  });

  const submit = (event) => {
    event.preventDefault();
    if (disabled || loading || hasUnconfirmed || pending.current) return;
    const confirmed = entries.filter(canSend);
    if (!confirmed.length) return;
    void run(async () => {
      const removed = [];
      const failures = new Map();
      let refreshNeeded = false;
      setProgress({ done: 0, total: confirmed.length });
      for (const [index, entry] of confirmed.entries()) {
        if (!inScope() || !canContinue.current) break;
        try {
          await deleteTask(projectId, entry.task);
          removed.push(entry.task.id);
        } catch (error) {
          const unknown = isUnconfirmedTaskWrite(error);
          const accessChanged = taskAccessChanged(error);
          const missing = errorStatus(error) === 404;
          failures.set(entry.task.id, {
            ...entry, error, unconfirmed: unknown,
            requiresCheck: unknown || needsNewTaskVersion(error) || accessChanged || missing,
          });
          refreshNeeded ||= missing || unknown;
          if (accessChanged && inScope()) onAccessChanged();
          if (unknown || accessChanged) break;
        }
        setProgress({ done: index + 1, total: confirmed.length });
      }
      if (!inScope()) return;
      const remaining = entries.filter(({ subject }) => !removed.includes(subject.id))
        .map((entry) => failures.get(entry.subject.id) ?? entry);
      setEntries(remaining);
      setRemovedCount((count) => count + removed.length);
      setProgress(null);
      if (removed.length) onRemoved(removed);
      else if (refreshNeeded) onRefresh();
      if (!remaining.length) onClose();
    });
  };

  const ready = entries.filter(canSend).length;
  const multiple = subjects.length > 1;
  return <Dialog open onClose={close} className="relative z-[70]">
    <DialogBackdrop className="fixed inset-0 bg-slate-950/55" />
    <div className="fixed inset-0 grid place-items-center p-4">
      <DialogPanel className="w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5 shadow-xl dark:bg-[#131b2e] dark:text-slate-100 max-h-[85vh]">
        <DialogTitle className="text-base font-semibold">{multiple ? `Xóa ${subjects.length} công việc?` : 'Xóa công việc?'}</DialogTitle>
        <form onSubmit={submit} className="mt-4 space-y-4">
          {loading && <p role="status" className="text-sm">Đang tải thông tin công việc…</p>}
          {removedCount > 0 && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">Đã xóa {removedCount} công việc.</p>}
          <ul className="space-y-2">
            {entries.map((entry) => <li key={entry.subject.id} className="space-y-2 rounded-md border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="break-words text-sm font-medium">{describe(entry.task ?? entry.subject)}</span>
                {entry.error && !canSend(entry) && (
                  <button type="button" className={buttonClass} disabled={busy || loading} onClick={() => check(entry)}>Tải lại công việc</button>
                )}
              </div>
              <TaskActionError error={entry.error} unconfirmed={entry.unconfirmed} projectId={projectId} issues={issues} />
            </li>)}
          </ul>
          {hasUnconfirmed && multiple && <p className="text-sm text-slate-600 dark:text-slate-300">
            Kiểm tra công việc chưa xác nhận trước khi xóa các công việc còn lại.
          </p>}
          {disabled && <p role="status" className="text-sm text-slate-500">Thao tác xóa hiện không khả dụng trong dự án.</p>}
          {progress && <p role="status" className="text-sm">Đang xóa công việc ({progress.done}/{progress.total})…</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" data-autofocus className={buttonClass} disabled={busy} onClick={close}>{removedCount ? 'Đóng' : 'Hủy'}</button>
            <button type="submit" disabled={disabled || busy || loading || hasUnconfirmed || !ready}
              className="rounded-md bg-rose-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50">
              {multiple ? `Xóa ${ready || entries.length} công việc` : 'Xóa công việc'}
            </button>
          </div>
        </form>
      </DialogPanel>
    </div>
  </Dialog>;
}
