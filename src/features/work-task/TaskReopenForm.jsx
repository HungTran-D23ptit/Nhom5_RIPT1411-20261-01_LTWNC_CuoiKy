import { useId, useRef, useState } from 'react';
import { errorCode, errorStatus } from 'src/features/kanban/errors';
import { buttonClass, inputClass, primaryClass } from './TaskDependencies';
import { TaskActionError } from './TaskActionError';
import { isCompletedTask, isUnconfirmedTaskWrite, needsNewTaskVersion, taskAccessChanged } from './taskActionErrors';
import { readTask, reopenTask } from './taskRequests';

export function TaskReopenForm({ projectId, task, issues, disabled, onBusyChange, onClose, onSaved, onLatest, onAccessChanged, onRefresh }) {
  const inputId = useId();
  const pending = useRef(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const [invalidReason, setInvalidReason] = useState('');
  const [requiresCheck, setRequiresCheck] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const value = reason.trim();
  const length = Array.from(value).length;
  const canReopen = isCompletedTask(task);

  const run = async (work) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    onBusyChange(true);
    try { await work(); }
    finally {
      pending.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  };

  const reload = () => run(async () => {
    try {
      const latest = await readTask(projectId, task.id);
      onLatest(latest);
      setRequiresCheck(false);
      setUnconfirmed(false);
      setError(isCompletedTask(latest) ? null : {
        message: 'Công việc đã đổi trạng thái. Kiểm tra lịch sử để xem thay đổi mới nhất.',
      });
      onRefresh();
    } catch (failure) {
      setUnconfirmed(false);
      setError(failure);
      if (taskAccessChanged(failure)) onAccessChanged();
      if (errorStatus(failure) === 404) onRefresh();
    }
  });

  const submit = (event) => {
    event.preventDefault();
    if (disabled || requiresCheck || !canReopen || pending.current) return;
    if (!length || length > 1000) {
      setInvalidReason(!length ? 'Nhập lý do mở lại công việc.' : 'Lý do mở lại tối đa 1.000 ký tự.');
      return;
    }
    void run(async () => {
      setError(null);
      setInvalidReason('');
      let updated;
      try {
        updated = await reopenTask(projectId, task, value);
      } catch (failure) {
        const detail = failure?.detail;
        const unknown = isUnconfirmedTaskWrite(failure);
        const inactive = errorCode(failure) === 'TASK_REOPEN_BLOCKED' && !detail?.blockedByTaskIds?.length && !detail?.completedDependentTaskIds?.length;
        const status = errorStatus(failure);
        const validation = Array.isArray(detail) ? detail.join(' ') : String(failure?.message ?? '');
        const badReason = status === 400 && /reason|lý do/i.test(validation);
        if (badReason) setInvalidReason('Lý do mở lại là bắt buộc và có tối đa 1.000 ký tự.');
        else setError(failure);
        setUnconfirmed(unknown);
        setRequiresCheck(unknown || (!badReason && needsNewTaskVersion(failure)) || inactive || status === 404);
        if (taskAccessChanged(failure)) onAccessChanged();
        if (status === 404) onRefresh();
        return;
      }
      onSaved(updated);
    });
  };

  return <form onSubmit={submit} className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10" aria-label="Mở lại công việc">
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Lý do mở lại</label>
      <textarea id={inputId} rows={3} className={inputClass} placeholder="Nhập lý do cần mở lại công việc này..." value={reason} disabled={busy}
        aria-required="true" aria-invalid={Boolean(invalidReason)} aria-describedby={`${inputId}-limit`}
        onChange={(event) => { setReason(event.target.value); setInvalidReason(''); }} />
      <p id={`${inputId}-limit`} className="text-[11px] text-slate-500 dark:text-slate-400">{length}/1.000 ký tự</p>
    </div>
    {invalidReason && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{invalidReason}</p>}
    <TaskActionError error={error} projectId={projectId} issues={issues} unconfirmed={unconfirmed} />
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className={buttonClass} disabled={busy} onClick={onClose}>Hủy</button>
      {requiresCheck && <button type="button" className={buttonClass} disabled={busy} onClick={reload}>Tải lại công việc</button>}
      <button type="submit" className={primaryClass} disabled={busy || disabled || requiresCheck || !canReopen}>
        {busy ? 'Đang xử lý…' : 'Xác nhận mở lại'}
      </button>
    </div>
  </form>;
}
