import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { MAX_COLUMNS, MAX_COLUMN_NAME_LENGTH, STATUS_GROUPS } from '../constants';
import { kanbanErrorMessage } from '../errors';
import type { BoardColumn, StatusGroup } from '../types';
import { control, input, primary, validateColumnName } from './columnControls';

interface Props {
  columns: BoardColumn[];
  disabled: boolean;
  onAdd: (name: string, statusGroup: StatusGroup) => Promise<unknown>;
  onClose: () => void;
}

const STATUS_GROUP_OPTIONS = Object.entries(STATUS_GROUPS).map(([id, { label }]) => ({
  value: id,
  label,
}));

export function AddColumnForm({ columns, disabled, onAdd, onClose }: Props) {
  const groupSelectId = useId();
  const [name, setName] = useState('');
  const [group, setGroup] = useState<StatusGroup>('TODO');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const validation = columns.length >= MAX_COLUMNS
    ? 'Bảng đã đạt tối đa 50 cột.'
    : validateColumnName(columns, name);
  const message = error || (name || columns.length >= MAX_COLUMNS ? validation : '');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving || disabled || validation) return;
    setSaving(true);
    setError('');
    try {
      await onAdd(name.trim(), group);
      toast.success('Đã thêm cột trạng thái');
      onClose();
    } catch (err) {
      const msg = kanbanErrorMessage(err);
      setError(msg);
      toast.error(msg);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-[#131b2e]">
      <label className="block space-y-1 text-xs font-medium">
        <span className="flex justify-between">Tên cột <span className="tabular-nums text-slate-500">{name.length}/{MAX_COLUMN_NAME_LENGTH}</span></span>
        <input autoFocus required maxLength={MAX_COLUMN_NAME_LENGTH} value={name} className={input} readOnly={saving}
          aria-invalid={Boolean(message)} onChange={(event) => { setName(event.target.value); setError(''); }} />
      </label>
      {message && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{message}</p>}
      <div className="block space-y-1 text-xs font-medium">
        <label htmlFor={groupSelectId} className="block">Nhóm trạng thái</label>
        <PlaneDropdown
          id={groupSelectId}
          value={group}
          onChange={(value) => setGroup(value as StatusGroup)}
          variant="select"
          showSearch={false}
          disabled={saving}
          dropdownWidth="w-full"
          triggerClassName="h-8 py-1 rounded-lg"
          options={STATUS_GROUP_OPTIONS}
        />
        <span className="block font-normal text-slate-500 dark:text-slate-400">{STATUS_GROUPS[group].description}</span>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className={control} onClick={onClose} disabled={saving}>Hủy</button>
        <button type="submit" className={primary} disabled={disabled || saving || Boolean(validation)}>{saving ? 'Đang thêm…' : 'Thêm cột'}</button>
      </div>
    </form>
  );
}
