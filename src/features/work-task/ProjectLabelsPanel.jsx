import { useEffect, useId, useRef, useState } from 'react';
import { errorCode, errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { normalizeLabelName } from './useProjectLabels';
import { buttonClass, inputClass, primaryClass } from './TaskDependencies';

const defaults = { id: null, name: '', color: '#3b82f6' };
const duplicateMessage = 'Tên nhãn đã tồn tại trong dự án.';

export function ProjectLabelsPanel({ project }) {
  const { activeProjectId, labels, labelsStatus, labelsError, refreshLabels, canManageLabels } = project;
  const id = useId();
  const nameInput = useRef(null);
  const pending = useRef(false);
  const [draft, setDraft] = useState(defaults);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (labelsStatus === 'ready' && deleting && !labels.some(({ id }) => id === deleting.id)) setDeleting(null);
  }, [deleting, labels, labelsStatus]);

  function changeDraft(value) {
    setDraft(value);
    setNameError('');
    setError('');
    setMessage('');
  }

  function rejectName(text) {
    setNameError(text);
    nameInput.current?.focus();
  }

  async function write(action, success, onSaved) {
    if (pending.current || !canManageLabels) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (await action()) {
        onSaved();
        setMessage(success);
      }
    } catch (failure) {
      const status = errorStatus(failure);
      if (errorCode(failure) === 'LABEL_NAME_CONFLICT') rejectName(duplicateMessage);
      else setError(kanbanErrorMessage(failure, 'Bạn không có quyền quản lý nhãn trong dự án này.'));
      if (status === 403 || errorCode(failure) === 'PROJECT_NOT_ACTIVE') project.reloadTaskAccess();
      if (!status || status === 408 || status >= 500 || status === 404 || errorCode(failure) === 'LABEL_NAME_CONFLICT') {
        void refreshLabels();
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    if (pending.current || deleting || !canManageLabels) return;
    const name = draft.name.trim();
    if (!name || name.length > 100) {
      rejectName(name ? 'Tên nhãn tối đa 100 ký tự.' : 'Nhập tên nhãn.');
      return;
    }
    if (!/^#[0-9a-f]{6}$/i.test(draft.color)) {
      setError('Màu nhãn phải có định dạng #RRGGBB.');
      return;
    }
    const normalized = normalizeLabelName(name);
    if (labelsStatus === 'ready' && labels.some((label) => label.id !== draft.id && normalizeLabelName(label.name) === normalized)) {
      rejectName(duplicateMessage);
      return;
    }
    const label = labels.find((entry) => entry.id === draft.id);
    if (label?.name === name && label.color.toLowerCase() === draft.color.toLowerCase()) {
      changeDraft(defaults);
      return;
    }
    setNameError('');
    void write(() => project.saveLabel(draft.id, { name, color: draft.color }),
      draft.id ? 'Đã cập nhật nhãn.' : 'Đã tạo nhãn.', () => setDraft(defaults));
  }

  return <section aria-labelledby={`${id}-title`} className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#0c111d]">
    <h3 id={`${id}-title`} className="text-sm font-bold">Nhãn dự án</h3>
    {!activeProjectId && <p className="text-sm text-slate-500">Chọn dự án để xem nhãn.</p>}
    {labelsStatus === 'loading' && <p role="status" className="text-sm text-slate-500">Đang tải nhãn…</p>}
    {labelsStatus === 'error' && <div className="space-y-2 text-sm">
      <p role="alert">{kanbanErrorMessage(labelsError, 'Bạn không có quyền xem nhãn trong dự án này.')}</p>
      <button type="button" className={buttonClass} disabled={busy} onClick={() => void refreshLabels()}>Thử lại</button>
    </div>}
    {labelsStatus === 'ready' && !labels.length && <p className="text-sm text-slate-500">Dự án chưa có nhãn.</p>}
    {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    {message && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
    {canManageLabels && <form onSubmit={save} noValidate className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-40 flex-1">
          <label className="text-sm font-medium" htmlFor={`${id}-name`}>Tên nhãn</label>
          <input ref={nameInput} id={`${id}-name`} className={inputClass} value={draft.name} maxLength={100}
            readOnly={busy || Boolean(deleting)} aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? `${id}-name-error` : undefined}
            onChange={(event) => { setDraft({ ...draft, name: event.target.value }); setNameError(''); }} />
        </div>
        <div>
          <label className="block text-sm font-medium" htmlFor={`${id}-color`}>Màu nhãn</label>
          <input id={`${id}-color`} type="color" className="h-9 w-12" value={draft.color} disabled={busy || Boolean(deleting)}
            onChange={(event) => setDraft({ ...draft, color: event.target.value })} />
        </div>
        <button type="submit" className={primaryClass} disabled={busy || Boolean(deleting) || labelsStatus !== 'ready'}>
          {busy && !deleting ? 'Đang lưu…' : draft.id ? 'Lưu nhãn' : 'Tạo nhãn'}
        </button>
        {draft.id && <button type="button" className={buttonClass} disabled={busy} onClick={() => changeDraft(defaults)}>Hủy sửa</button>}
      </div>
      {nameError && <p id={`${id}-name-error`} role="alert" className="text-sm text-rose-700 dark:text-rose-300">{nameError}</p>}
    </form>}
    {labels.length > 0 && <ul className="divide-y divide-slate-200 dark:divide-slate-700">
      {labels.map((label) => <li key={label.id} className="space-y-2 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-2 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: label.color }} />
            <span className="break-all">{label.name}</span>
          </span>
          {canManageLabels && <div className="flex gap-2">
            <button type="button" className={buttonClass} aria-label={`Sửa nhãn ${label.name}`} disabled={busy || Boolean(deleting)}
              onClick={() => { changeDraft({ ...label, color: label.color.toLowerCase() }); nameInput.current?.focus(); }}>Sửa</button>
            <button type="button" className={buttonClass} aria-label={`Xóa nhãn ${label.name}`} disabled={busy || Boolean(deleting)}
              onClick={() => { setDeleting(label); setError(''); setMessage(''); }}>Xóa</button>
          </div>}
        </div>
        {canManageLabels && deleting?.id === label.id && <div role="group" aria-label={`Xác nhận xóa nhãn ${label.name}`} className="space-y-2 text-sm">
          <p>Nhãn “{label.name}” sẽ được gỡ khỏi các công việc đang sử dụng. Các công việc vẫn được giữ lại.</p>
          <div className="flex gap-2">
            <button type="button" className={buttonClass} disabled={busy} onClick={() => setDeleting(null)}>Hủy</button>
            <button type="button" className={buttonClass} disabled={busy} onClick={() => void write(
              () => project.deleteLabel(label.id), 'Đã xóa nhãn.', () => {
                if (draft.id === label.id) setDraft(defaults);
                setDeleting(null);
              },
            )}>{busy ? 'Đang xóa…' : 'Xóa nhãn'}</button>
          </div>
        </div>}
      </li>)}
    </ul>}
  </section>;
}
