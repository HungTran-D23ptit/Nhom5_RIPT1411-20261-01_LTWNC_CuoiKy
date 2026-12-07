import { useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { isDependencyBlocked } from '../taskPlacement';
import { control } from './columnControls';

const selectClass = 'w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900';

export function MoveTaskDialog({ task, columns, visibleCards, manual, blocked, allowed, error, onClose, onMove }) {
  const [columnId, setColumnId] = useState(task.columnId ?? '');
  const [beforeTaskId, setBeforeTaskId] = useState('');
  const column = columns.find(({ id }) => id === columnId);
  const cards = manual ? (visibleCards.get(columnId) ?? []).filter(({ id }) => id !== task.id) : [];
  const canSubmit = allowed === true && column && !isDependencyBlocked(task, column, blocked) &&
    (!beforeTaskId || cards.some(({ id }) => id === beforeTaskId));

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
            <label className="block space-y-1 text-sm">
              <span>Cột đích</span>
              <select className={selectClass} value={columnId} disabled={allowed !== true} onChange={(event) => {
                setColumnId(event.target.value);
                setBeforeTaskId('');
              }}>
                {!column && <option value="">Chọn cột</option>}
                {columns.map((item) => {
                  const locked = isDependencyBlocked(task, item, blocked);
                  return <option key={item.id} value={item.id} disabled={locked}>{item.title}{locked ? ' · Bị chặn bởi phụ thuộc' : ''}</option>;
                })}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span>Vị trí</span>
              <select className={selectClass} value={beforeTaskId} disabled={allowed !== true} onChange={(event) => setBeforeTaskId(event.target.value)}>
                <option value="">Cuối cột</option>
                {cards.map((card) => <option key={card.id} value={card.id}>Trước {card.key} · {card.title}</option>)}
              </select>
            </label>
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
