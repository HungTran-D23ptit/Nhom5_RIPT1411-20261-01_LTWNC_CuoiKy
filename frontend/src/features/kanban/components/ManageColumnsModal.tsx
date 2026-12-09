import { useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { ArrowDownIcon, ArrowUpIcon, PencilSquareIcon, TrashIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { toast } from 'sonner';
import { STATUS_GROUPS } from '../constants';
import { kanbanErrorMessage } from '../errors';
import type { BoardColumn } from '../types';
import { ColumnNameEditor } from './ColumnNameEditor';
import { control, iconButton, keepGroupMessage, moveColumnId, primary } from './columnControls';

interface Props {
  columns: BoardColumn[];
  disabled: boolean;
  onClose: () => void;
  onRename: (id: string, name: string) => Promise<unknown>;
  onReorder: (ids: string[]) => Promise<unknown>;
  onDelete: (column: BoardColumn) => void;
}

export function ManageColumnsModal({ columns, disabled, onClose, onRename, onReorder, onDelete }: Props) {
  const [draft, setDraft] = useState<string[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const byId = new Map(columns.map((col) => [col.id, col]));
  const ids = draft
    ? [...draft.filter((id) => byId.has(id)), ...columns.filter(({ id }) => !draft.includes(id)).map(({ id }) => id)]
    : columns.map(({ id }) => id);
  const hasChanges = ids.some((id, index) => id !== columns[index]?.id);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await onReorder(ids);
      toast.success('Đã cập nhật thứ tự cột');
      onClose();
    } catch (err) {
      const msg = kanbanErrorMessage(err);
      setError(msg);
      toast.error(msg);
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={() => { if (!disabled && !saving) onClose(); }} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-slate-950/45" />
      <div className="fixed inset-0 grid place-items-center overflow-y-auto p-4">
        <DialogPanel className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-[#131b2e] dark:text-slate-100">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-base font-semibold">Quản lý cột</DialogTitle>
            <button type="button" aria-label="Đóng" className={iconButton} onClick={onClose} disabled={disabled || saving}><XMarkIcon className="size-4" /></button>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Khi tự động đổi trạng thái, công việc được đưa vào cột đầu tiên của nhóm mới.</p>
          <ul className="my-4 min-h-0 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {ids.map((id, index) => {
              const col = byId.get(id);
              if (!col) return null;
              const canDelete = columns.some((other) => other.id !== id && other.statusGroup === col.statusGroup);
              return (
                <li key={id} className="flex items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    {editingId === id
                      ? <ColumnNameEditor column={col} columns={columns} onRename={onRename} onClose={() => setEditingId(null)} disabled={disabled} />
                      : <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium" title={col.title}>{col.title}</span>
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">{STATUS_GROUPS[col.statusGroup].label}</span>
                        </div>}
                  </div>
                  <button type="button" aria-label={`Đưa ${col.title} lên`} className={iconButton} disabled={disabled || index === 0} onClick={() => setDraft(moveColumnId(ids, id, -1))}><ArrowUpIcon className="size-4" /></button>
                  <button type="button" aria-label={`Đưa ${col.title} xuống`} className={iconButton} disabled={disabled || index === ids.length - 1} onClick={() => setDraft(moveColumnId(ids, id, 1))}><ArrowDownIcon className="size-4" /></button>
                  <button type="button" aria-label={`Đổi tên ${col.title}`} className={iconButton} disabled={disabled} onClick={() => setEditingId(id)}><PencilSquareIcon className="size-4" /></button>
                  <span title={canDelete ? undefined : keepGroupMessage}>
                    <button type="button" aria-label={`Xóa cột ${col.title}`} className={`${iconButton} text-red-600 dark:text-red-400`} disabled={disabled || !canDelete} onClick={() => onDelete(col)}><TrashIcon className="size-4" /></button>
                  </span>
                </li>
              );
            })}
          </ul>
          {error && <p role="alert" className="mb-3 text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={control} onClick={onClose} disabled={disabled || saving}>Đóng</button>
            <button type="button" className={primary} onClick={save} disabled={disabled || saving || !hasChanges}>{saving ? 'Đang lưu…' : 'Lưu thứ tự'}</button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
