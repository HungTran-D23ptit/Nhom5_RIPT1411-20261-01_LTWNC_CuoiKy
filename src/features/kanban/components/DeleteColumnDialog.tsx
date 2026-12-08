import { useEffect, useId, useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { toast } from 'sonner';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { errorCode, errorStatus, kanbanErrorMessage } from '../errors';
import type { deleteColumnWithMove } from '../deleteColumnFlow';
import type { BoardColumn } from '../types';
import { control, keepGroupMessage } from './columnControls';

interface Props {
  column: BoardColumn;
  columns: BoardColumn[];
  taskCount: number;
  disabled: boolean;
  onClose: () => void;
  onDelete: (id: string, targetId: string | undefined, onProgress: (completed: number, total: number) => void) => ReturnType<typeof deleteColumnWithMove>;
}

export function DeleteColumnDialog({ column, columns, taskCount, disabled, onClose, onDelete }: Props) {
  const targetSelectId = useId();
  const destinations = columns.filter((col) => col.id !== column.id && col.statusGroup === column.statusGroup);
  const [targetId, setTargetId] = useState(destinations[0]?.id ?? '');
  const [confirmation, setConfirmation] = useState<{ id: string; count: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ completed: number; total: number } | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof deleteColumnWithMove>> | null>(null);
  const [error, setError] = useState('');
  const [moved, setMoved] = useState(0);
  const target = destinations.find((col) => col.id === targetId) ?? destinations[0];
  const hasTasks = taskCount > 0;
  const confirmed = Boolean(confirmation && confirmation.id === target?.id && confirmation.count === taskCount);
  const destinationOptions = destinations.map((col) => ({ value: col.id, label: col.title }));

  useEffect(() => {
    if (!busy) return;
    const keepOpen = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', keepOpen);
    return () => window.removeEventListener('beforeunload', keepOpen);
  }, [busy]);

  const submit = async () => {
    if (busy || disabled || !destinations.length || (hasTasks && (!target || !confirmed))) return;
    setBusy(true);
    setProgress(null);
    setResult(null);
    setError('');
    try {
      const response = await onDelete(column.id, hasTasks ? target?.id : undefined, (completed, total) => setProgress({ completed, total }));
      if (response.ok) {
        const count = moved + response.moved;
        toast.success(response.moved && target
          ? `Đã chuyển ${response.moved} công việc sang ${target.title} và xóa cột ${column.title}.`
          : `Đã xóa cột ${column.title}${count ? ` sau khi chuyển ${count} công việc` : ''}.`);
        onClose();
      } else {
        setResult(response);
        setMoved((count) => count + response.moved);
        if (!response.failed?.length) setError('Cột vừa có thêm công việc. Kiểm tra cột đích và thử lại.');
      }
    } catch (err) {
      const message = kanbanErrorMessage(err);
      if (errorStatus(err) === 403 || errorCode(err) === 'PROJECT_NOT_ACTIVE' || errorCode(err) === 'KANBAN_COLUMN_NOT_FOUND') {
        toast.error(message);
        onClose();
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={() => { if (!busy) onClose(); }} className="relative z-[60]">
      <DialogBackdrop className="fixed inset-0 bg-slate-950/50" />
      <div className="fixed inset-0 grid place-items-center overflow-y-auto p-4">
        <DialogPanel className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-[#131b2e] dark:text-slate-100">
          <DialogTitle className="text-base font-semibold">Xóa cột {column.title}?</DialogTitle>
          {hasTasks ? (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">Cột đang có {taskCount} công việc. Chọn cột cùng nhóm trạng thái để chuyển công việc sang.</p>
              <div className="block space-y-1 text-xs font-medium">
                <label htmlFor={targetSelectId} className="block">Cột đích</label>
                <PlaneDropdown
                  id={targetSelectId}
                  value={target?.id ?? ''}
                  onChange={(value) => { setTargetId(value); setConfirmation(null); }}
                  variant="select"
                  showSearch={destinations.length > 5}
                  disabled={busy || !destinations.length}
                  placeholder="Chọn cột đích"
                  dropdownWidth="w-full"
                  triggerClassName="h-9 py-1.5 rounded-lg"
                  options={destinationOptions}
                />
              </div>
              {target && (
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 accent-blue-600" checked={confirmed} disabled={busy}
                    onChange={(event) => setConfirmation(event.target.checked ? { id: target.id, count: taskCount } : null)} />
                  <span>Tôi xác nhận chuyển {taskCount} công việc sang <strong>{target.title}</strong> rồi xóa cột <strong>{column.title}</strong>.</span>
                </label>
              )}
            </>
          ) : <p className="text-sm text-slate-600 dark:text-slate-300">Thao tác xóa cột trống này không thể hoàn tác.</p>}

          {!destinations.length && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{keepGroupMessage}</p>}
          {busy && (
            <div role="status" className="space-y-1 text-sm">
              <p>{progress?.total ? `Đang chuyển ${progress.completed}/${progress.total} công việc…` : 'Đang kiểm tra cột…'}</p>
              {progress?.total ? <progress aria-label="Tiến trình chuyển công việc" max={progress.total} value={progress.completed} className="h-2 w-full accent-blue-600" /> : null}
            </div>
          )}
          {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          {result && !result.ok && result.failed?.length ? (
            <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-200">
              <p>Đã chuyển {result.moved} công việc. Hãy thử lại với các công việc còn lại.</p>
              <ul className="mt-1 max-h-24 list-inside list-disc overflow-y-auto">
                {result.failed.map(({ card, error: failure }) => (
                  <li key={card.id}>{card.code || card.id.slice(-6).toUpperCase()} · {kanbanErrorMessage(failure)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <button type="button" className={control} disabled={busy} onClick={onClose}>Hủy</button>
            <button type="button" className="cursor-pointer rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-45"
              disabled={busy || disabled || !destinations.length || (hasTasks && !confirmed)} onClick={submit}>
              {busy ? 'Đang xử lý…' : (result || error) ? 'Thử lại' : hasTasks ? 'Chuyển và xóa' : 'Xóa cột'}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
