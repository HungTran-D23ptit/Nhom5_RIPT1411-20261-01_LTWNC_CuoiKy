import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  CheckIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  PlusIcon,
  TagIcon,
  TrashIcon,
} from '@heroicons/react/20/solid';
import { errorCode, errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { normalizeLabelName } from './useProjectLabels';
import { buttonClass, inputClass, primaryClass } from './TaskDependencies';

const defaults = { id: null, name: '', color: '#3b82f6' };
const duplicateMessage = 'Tên nhãn đã tồn tại trong dự án.';

const COLOR_PRESETS = [
  '#3b82f6',
  '#0ea5e9',
  '#10b981',
  '#84cc16',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#64748b',
];

const SUGGESTED_LABELS = [
  { name: 'Feature', color: '#8b5cf6' },
  { name: 'Bug', color: '#ef4444' },
  { name: 'Improvement', color: '#3b82f6' },
  { name: 'Documentation', color: '#10b981' },
  { name: 'Design', color: '#ec4899' },
  { name: 'Research', color: '#f59e0b' },
];

export function ProjectLabelsPanel({ project }) {
  const { activeProjectId, labels, labelsStatus, labelsError, refreshLabels, canManageLabels } = project;
  const id = useId();
  const nameInput = useRef(null);
  const pending = useRef(false);
  const [draft, setDraft] = useState(defaults);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (labelsStatus === 'ready' && deleting && !labels.some(({ id: labelId }) => labelId === deleting.id)) {
      setDeleting(null);
    }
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
        toast.success(success);
      }
    } catch (failure) {
      const status = errorStatus(failure);
      if (errorCode(failure) === 'LABEL_NAME_CONFLICT') {
        rejectName(duplicateMessage);
        toast.error(duplicateMessage);
      } else {
        const msg = kanbanErrorMessage(failure, 'Bạn không có quyền quản lý nhãn trong dự án này.');
        setError(msg);
        toast.error(msg);
      }
      if (status === 403 || errorCode(failure) === 'PROJECT_NOT_ACTIVE') project.reloadTaskAccess?.();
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

  const normalizedQuery = normalizeLabelName(search);
  const filteredLabels = normalizedQuery
    ? labels.filter((label) => normalizeLabelName(label.name).includes(normalizedQuery))
    : labels;
  const formLocked = busy || Boolean(deleting);

  return <section aria-labelledby={`${id}-title`} className="space-y-5 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs sm:p-6 dark:border-[#1e293b] dark:bg-[#0c111d]">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <h3 id={`${id}-title`} className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">Nhãn dự án</h3>
          {labelsStatus === 'ready' && (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {labels.length}
            </span>
          )}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Dùng nhãn để phân loại và lọc nhanh công việc theo loại hạng mục hoặc phạm vi phụ trách.
        </p>
      </div>
    </div>

    {!activeProjectId && <p className="text-xs text-slate-500">Chọn dự án để xem nhãn.</p>}
    {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>}
    {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">{message}</p>}

    {canManageLabels && <form onSubmit={save} noValidate className={`space-y-3.5 rounded-xl border p-4 transition-colors ${
      draft.id
        ? 'border-blue-200 bg-blue-50/40 dark:border-blue-500/30 dark:bg-blue-500/10'
        : 'border-slate-200/80 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40'
    }`}>
      {draft.id && (
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-blue-700 dark:text-blue-300">
          <span>Đang chỉnh sửa nhãn</span>
          <button type="button" className="cursor-pointer font-medium underline hover:text-blue-800 dark:hover:text-blue-200" disabled={busy} onClick={() => changeDraft(defaults)}>
            Hủy sửa
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200" htmlFor={`${id}-name`}>Tên nhãn</label>
            <span className="tabular-nums text-[11px] text-slate-400">{draft.name.length}/100</span>
          </div>
          <input
            ref={nameInput}
            id={`${id}-name`}
            className={`${inputClass} h-9 py-1.5`}
            placeholder="Ví dụ: Feature, Bug, Improvement, Documentation..."
            value={draft.name}
            maxLength={100}
            readOnly={formLocked}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? `${id}-name-error` : undefined}
            onChange={(event) => { setDraft({ ...draft, name: event.target.value }); setNameError(''); }}
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">Xem trước</span>
          <div className="flex h-9 items-center">
            <span
              className="inline-flex max-w-44 items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: `${draft.color}18`,
                borderColor: `${draft.color}45`,
                color: draft.color,
              }}
            >
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: draft.color }} aria-hidden="true" />
              <span className="truncate">{draft.name.trim() || 'Tên nhãn mẫu'}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="submit" className={`${primaryClass} h-9 px-4`} disabled={formLocked || labelsStatus !== 'ready'}>
            {!draft.id && <PlusIcon className="size-3.5" aria-hidden="true" />}
            {busy && !deleting ? 'Đang lưu…' : draft.id ? 'Lưu nhãn' : 'Tạo nhãn'}
          </button>
          {draft.id && <button type="button" className={`${buttonClass} h-9`} disabled={busy} onClick={() => changeDraft(defaults)}>Hủy sửa</button>}
        </div>
      </div>

      {nameError && <p id={`${id}-name-error`} role="alert" className="text-xs text-rose-600 dark:text-rose-400">{nameError}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-slate-600 dark:text-slate-300">Chọn nhanh màu:</span>
          {COLOR_PRESETS.map((hex) => {
            const active = draft.color.toLowerCase() === hex;
            return <button
              key={hex}
              type="button"
              disabled={formLocked}
              aria-label={`Chọn màu ${hex}`}
              title={hex.toUpperCase()}
              onClick={() => setDraft({ ...draft, color: hex })}
              className={`flex size-6 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50 ${
                active ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900' : 'ring-1 ring-black/10'
              }`}
              style={{ backgroundColor: hex }}
            >
              {active && <CheckIcon className="size-3.5 text-white drop-shadow-xs" aria-hidden="true" />}
            </button>;
          })}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor={`${id}-color`}>Màu nhãn</label>
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900">
            <input
              id={`${id}-color`}
              type="color"
              className="size-5 cursor-pointer rounded border-0 bg-transparent p-0 disabled:cursor-not-allowed"
              value={draft.color}
              disabled={formLocked}
              onChange={(event) => setDraft({ ...draft, color: event.target.value })}
            />
            <span className="font-mono text-[11px] font-medium uppercase text-slate-600 dark:text-slate-300">
              {draft.color}
            </span>
          </div>
        </div>
      </div>
    </form>}

    {labelsStatus === 'loading' && <p role="status" className="py-6 text-center text-xs text-slate-500">Đang tải nhãn…</p>}

    {labelsStatus === 'error' && <div className="flex flex-col items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/50 p-5 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
      <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{kanbanErrorMessage(labelsError, 'Bạn không có quyền xem nhãn trong dự án này.')}</p>
      <button type="button" className={buttonClass} disabled={busy} onClick={() => void refreshLabels()}>Thử lại</button>
    </div>}

    {labelsStatus === 'ready' && !labels.length && <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-8 text-center dark:border-slate-800 dark:bg-slate-900/20">
      <span className="flex size-10 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500" aria-hidden="true">
        <TagIcon className="size-5" />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Dự án chưa có nhãn.</p>
        {canManageLabels && <p className="text-xs text-slate-500 dark:text-slate-400">Nhập tên ở trên hoặc bấm vào một gợi ý bên dưới để điền nhanh:</p>}
      </div>
      {canManageLabels && <div className="flex flex-wrap justify-center gap-1.5">
        {SUGGESTED_LABELS.map((item) => <button
          key={item.name}
          type="button"
          disabled={formLocked}
          onClick={() => {
            changeDraft({ id: null, name: item.name, color: item.color });
            nameInput.current?.focus();
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-500/40"
        >
          <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
          <span>{item.name}</span>
          <PlusIcon className="size-3 text-slate-400" aria-hidden="true" />
        </button>)}
      </div>}
    </div>}

    {labels.length > 0 && <div className="space-y-3">
      {labels.length > 5 && <div className="relative max-w-xs">
        <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          aria-label="Tìm nhãn dự án"
          placeholder="Tìm nhãn theo tên..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={`${inputClass} py-1.5 pl-8 text-xs`}
        />
      </div>}

      {filteredLabels.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800">
          Không tìm thấy nhãn phù hợp.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
          {filteredLabels.map((label) => {
            const isEditingThis = draft.id === label.id;
            return <li key={label.id} className={`space-y-2.5 px-4 py-3 transition-colors ${
              isEditingThis ? 'bg-blue-50/40 dark:bg-blue-500/10' : 'bg-white hover:bg-slate-50/70 dark:bg-[#0c111d] dark:hover:bg-slate-900/40'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                    style={{
                      backgroundColor: `${label.color}18`,
                      borderColor: `${label.color}45`,
                      color: label.color,
                    }}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: label.color }} aria-hidden="true" />
                    <span className="break-all">{label.name}</span>
                  </span>
                  <span className="hidden font-mono text-[11px] uppercase text-slate-400 sm:inline">
                    {label.color}
                  </span>
                </div>
                {canManageLabels && <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    aria-label={`Sửa nhãn ${label.name}`}
                    title="Chỉnh sửa nhãn"
                    disabled={formLocked}
                    onClick={() => { changeDraft({ ...label, color: label.color.toLowerCase() }); nameInput.current?.focus(); }}
                  >
                    <PencilSquareIcon className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg p-1.5 text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-400 dark:hover:bg-rose-500/10"
                    aria-label={`Xóa nhãn ${label.name}`}
                    title="Xóa nhãn"
                    disabled={formLocked}
                    onClick={() => { setDeleting(label); setError(''); setMessage(''); }}
                  >
                    <TrashIcon className="size-4" aria-hidden="true" />
                  </button>
                </div>}
              </div>

              {canManageLabels && deleting?.id === label.id && <div role="group" aria-label={`Xác nhận xóa nhãn ${label.name}`} className="space-y-2.5 rounded-lg border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                <p>Nhãn “{label.name}” sẽ được gỡ khỏi các công việc đang sử dụng. Các công việc vẫn được giữ lại.</p>
                <div className="flex justify-end gap-2">
                  <button type="button" className={buttonClass} disabled={busy} onClick={() => setDeleting(null)}>Hủy</button>
                  <button type="button" className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-50" disabled={busy} onClick={() => void write(
                    () => project.deleteLabel(label.id), 'Đã xóa nhãn.', () => {
                      if (draft.id === label.id) setDraft(defaults);
                      setDeleting(null);
                    },
                  )}>{busy ? 'Đang xóa…' : 'Xóa nhãn'}</button>
                </div>
              </div>}
            </li>;
          })}
        </ul>
      )}
    </div>}

    {!canManageLabels && activeProjectId && labelsStatus === 'ready' && (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Bạn đang ở chế độ chỉ xem. Chỉ Chủ dự án hoặc vai trò có quyền quản lý nhãn mới có thể thêm, sửa hoặc xóa nhãn.
      </p>
    )}
  </section>;
}
