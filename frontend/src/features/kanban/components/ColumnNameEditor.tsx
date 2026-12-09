import { useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { MAX_COLUMN_NAME_LENGTH } from '../constants';
import { kanbanErrorMessage } from '../errors';
import type { BoardColumn } from '../types';
import { control, input, validateColumnName } from './columnControls';

interface Props {
  column: BoardColumn;
  columns: BoardColumn[];
  onRename: (id: string, name: string) => Promise<unknown>;
  onClose: () => void;
  disabled: boolean;
}

export function ColumnNameEditor({ column, columns, onRename, onClose, disabled }: Props) {
  const [name, setName] = useState(column.title);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (submitting.current || disabled) return;
    if (name.trim() === column.title) {
      onClose();
      return;
    }
    const invalid = validateColumnName(columns, name, column.id);
    if (invalid) {
      setError(invalid);
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError('');
    try {
      await onRename(column.id, name.trim());
      toast.success('Đã đổi tên cột trạng thái');
      onClose();
    } catch (err) {
      const msg = kanbanErrorMessage(err);
      setError(msg);
      toast.error(msg);
      setSaving(false);
      submitting.current = false;
    }
  };

  return (
    <form className="min-w-0 flex-1" onSubmit={save} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) void save();
    }} onKeyDown={(event) => {
      if (event.key === 'Escape' && !saving) {
        event.stopPropagation();
        onClose();
      }
    }}>
      <div className="flex gap-1">
        <input autoFocus aria-label="Tên cột mới" aria-invalid={Boolean(error)} className={input} maxLength={MAX_COLUMN_NAME_LENGTH} value={name}
          readOnly={saving} onChange={(event) => { setName(event.target.value); setError(''); }} />
        <button type="submit" className={control} disabled={saving || disabled}>Lưu</button>
      </div>
      {error
        ? <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>
        : <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Nhóm trạng thái và luật duyệt được giữ nguyên.</p>}
    </form>
  );
}
