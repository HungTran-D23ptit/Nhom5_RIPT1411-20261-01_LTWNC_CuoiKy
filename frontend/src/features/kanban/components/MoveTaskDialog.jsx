import { useId, useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { isDependencyBlocked } from '../taskPlacement';
import { control } from './columnControls';

export function MoveTaskDialog({ task, columns, visibleCards, manual, blocked, allowed, error, onClose, onMove }) {
  const columnSelectId = useId();
  const positionSelectId = useId();
  const [columnId, setColumnId] = useState(task.columnId ?? '');
  const [beforeTaskId, setBeforeTaskId] = useState('');
  const column = columns.find(({ id }) => id === columnId);
  const cards = manual ? (visibleCards.get(columnId) ?? []).filter(({ id }) => id !== task.id) : [];
  const canSubmit = allowed === true && column && !isDependencyBlocked(task, column, blocked) &&
    (!beforeTaskId || cards.some(({ id }) => id === beforeTaskId));

  const columnOptions = columns.map((item) => {
    const locked = isDependencyBlocked(task, item, blocked);
    return {
      value: item.id,
      label: item.title,
      sublabel: locked ? 'Bị chặn bởi phụ thuộc' : undefined,
      disabled: locked,
    };
  });

  const positionOptions = [
    { value: '', label: 'Cuối cột' },
    ...cards.map((card) => ({
      value: card.id,
      label: `Trước ${card.key} · ${card.title}`,
    })),
  ];

  return (
    <Dialog open onClose={onClose} className="relative z-60">
      <DialogBackdrop className="fixed inset-0 bg-slate-950/50" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <DialogTitle className="font-semibold text-slate-900 dark:text-slate-100">Di chuyển {task.key}</DialogTitle>
          <form className="mt-3 space-y-3" onSubmit={(event) => {
            event.preventDefault();
            if (canSubmit) onMove(columnId, beforeTaskId || null);
          }}>
            <div className="block space-y-1 text-sm">
              <label htmlFor={columnSelectId} className="block text-xs font-medium text-slate-600 dark:text-slate-300">Cột đích</label>
              <PlaneDropdown
                id={columnSelectId}
                value={columnId}
                onChange={(value) => {
                  setColumnId(value);
                  setBeforeTaskId('');
                }}
                variant="select"
                showSearch={columns.length > 5}
                disabled={allowed !== true}
                placeholder="Chọn cột"
                dropdownWidth="w-full"
                triggerClassName="h-9 py-1.5 rounded-lg"
                options={columnOptions}
              />
            </div>
            <div className="block space-y-1 text-sm">
              <label htmlFor={positionSelectId} className="block text-xs font-medium text-slate-600 dark:text-slate-300">Vị trí</label>
              <PlaneDropdown
                id={positionSelectId}
                value={beforeTaskId}
                onChange={setBeforeTaskId}
                variant="select"
                showSearch={cards.length > 5}
                disabled={allowed !== true}
                dropdownWidth="w-full"
                triggerClassName="h-9 py-1.5 rounded-lg"
                options={positionOptions}
              />
            </div>
            {error || allowed === false ? <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error || 'Bạn không có quyền di chuyển công việc này.'}</p>
              : allowed === undefined && <p role="status" className="text-xs">Đang kiểm tra quyền di chuyển…</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={control} onClick={onClose}>Hủy</button>
              <button type="submit" className={`${control} bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50`} disabled={!canSubmit}>Di chuyển</button>
            </div>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
