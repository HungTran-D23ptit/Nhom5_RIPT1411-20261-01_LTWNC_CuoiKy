import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { cancelExtension, decideExtension, listTaskExtensions, requestExtension, workErrorMessage } from 'api/work';
import { unwrapData } from 'src/features/shared/types/api';
import { buttonClass, formatDateTime, inputClass } from './format';
import { Badge, EmptyText, InlineError, WidgetSection } from './ui';
import { PlusIcon } from './icons';
import { PlaneDatePicker } from '../PlaneDatePicker';

const STATUS = {
  PENDING: { tone: 'warning', text: 'Chờ duyệt' },
  APPROVED: { tone: 'success', text: 'Đã duyệt' },
  REJECTED: { tone: 'danger', text: 'Từ chối' },
  CANCELLED: { tone: 'neutral', text: 'Đã hủy' },
};

/** Mục 45 — Xin gia hạn; Owner duyệt/từ chối (`canDecide`, backend vẫn tự kiểm tra quyền). */
export default function ExtensionSection({ projectId, taskId, userId, canDecide = false, canRequest = true, canCancel = true, memberName, isOpen, onToggle, adding, setAdding, onChanged }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ requestedDueDate: '', reason: '' });
  const [rejecting, setRejecting] = useState({ id: null, reason: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listTaskExtensions(projectId, taskId, { limit: 20 });
      setItems(unwrapData(res.data).items || []);
      setError('');
    } catch (err) {
      setError(workErrorMessage(err, 'Không tải được lịch sử gia hạn'));
    } finally {
      setLoading(false);
    }
  }, [projectId, taskId]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action, fallback, after) => {
    setBusy(true);
    setError('');
    try {
      await action();
      after?.();
      await load();
      onChanged?.();
    } catch (err) {
      setError(workErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const pending = items.find((r) => r.status === 'PENDING') || null;

  const submit = (e) => {
    e.preventDefault();
    if (!canRequest || !form.requestedDueDate || !form.reason.trim()) return;
    run(
      () => requestExtension(projectId, taskId, { requestedDueDate: dayjs(form.requestedDueDate).toISOString(), reason: form.reason.trim() }),
      'Không gửi được yêu cầu gia hạn',
      () => {
        setForm({ requestedDueDate: '', reason: '' });
        setAdding(false);
      },
    );
  };

  return (
    <WidgetSection
      title="Gia hạn"
      count={items.length}
      isOpen={isOpen}
      onToggle={onToggle}
      accessory={pending && <Badge tone="warning">Chờ duyệt</Badge>}
      actions={
        canRequest && !pending && (
          <button type="button" className={buttonClass.icon} aria-label="Xin gia hạn" onClick={() => setAdding(!adding)}>
            <PlusIcon />
          </button>
        )
      }
    >
      {canRequest && adding && !pending && (
        <form onSubmit={submit} className="mb-3 space-y-2 rounded-md border border-[#e2e8f0] p-2.5 dark:border-[#1e293b]">
          <div className="flex items-center gap-2">
            <label className="shrink-0 text-xs text-[#64748b]" htmlFor={`ext-date-${taskId}`}>
              Hạn mới
            </label>
            <PlaneDatePicker
              id={`ext-date-${taskId}`}
              ariaLabel="Hạn mới"
              enableTime
              value={form.requestedDueDate}
              min={dayjs().format('YYYY-MM-DDTHH:mm')}
              onChange={(val) => setForm((f) => ({ ...f, requestedDueDate: val }))}
              className="flex-1"
              triggerClassName="h-8 py-1 rounded-lg"
            />
          </div>
          <textarea
            className={`${inputClass} min-h-[52px] resize-y`}
            placeholder="Lý do xin gia hạn"
            maxLength={1000}
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            aria-label="Lý do xin gia hạn"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#94a3b8]">Hạn chỉ đổi khi Owner duyệt.</span>
            <span className="flex gap-2">
              <button type="button" className={buttonClass.neutral} onClick={() => setAdding(false)}>
                Hủy
              </button>
              <button type="submit" className={buttonClass.primary} disabled={busy || !form.requestedDueDate || !form.reason.trim()}>
                Gửi yêu cầu
              </button>
            </span>
          </div>
        </form>
      )}

      {loading ? (
        <EmptyText>Đang tải…</EmptyText>
      ) : items.length === 0 ? (
        <EmptyText>Chưa có yêu cầu gia hạn nào.</EmptyText>
      ) : (
        <ul className="space-y-2">
          {items.map((r) => {
            const status = STATUS[r.status] || STATUS.PENDING;
            return (
              <li key={r.id} className="rounded-md border border-[#e2e8f0] px-3 py-2 dark:border-[#1e293b]">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-xs text-[#0f172a] dark:text-[#f8fafc]">
                    <span className="text-[#94a3b8] line-through">{formatDateTime(r.currentDueDate)}</span>
                    <span className="mx-1.5 text-[#94a3b8]">→</span>
                    <span className="font-medium">{formatDateTime(r.requestedDueDate)}</span>
                  </span>
                  <Badge tone={status.tone}>{status.text}</Badge>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-xs text-[#64748b] dark:text-[#94a3b8]">{r.reason}</p>
                <p className="mt-1 text-[11px] text-[#94a3b8]">
                  {memberName(r.requestedBy)} · {formatDateTime(r.createdAt)}
                  {r.decisionReason && ` · Phản hồi: ${r.decisionReason}`}
                </p>

                {r.status === 'PENDING' && (
                  <div className="mt-2 flex flex-wrap justify-end gap-2">
                    {rejecting.id === r.id ? (
                      <div className="flex w-full gap-2">
                        <input
                          className={inputClass}
                          placeholder="Lý do từ chối"
                          maxLength={1000}
                          value={rejecting.reason}
                          onChange={(e) => setRejecting({ id: r.id, reason: e.target.value })}
                          aria-label="Lý do từ chối gia hạn"
                        />
                        <button type="button" className={buttonClass.neutral} onClick={() => setRejecting({ id: null, reason: '' })}>
                          Hủy
                        </button>
                        <button
                          type="button"
                          className={buttonClass.danger}
                          disabled={busy || !rejecting.reason.trim()}
                          onClick={() =>
                            run(
                              () => decideExtension(projectId, taskId, r.id, { decision: 'REJECTED', reason: rejecting.reason.trim() }),
                              'Không từ chối được yêu cầu',
                              () => setRejecting({ id: null, reason: '' }),
                            )
                          }
                        >
                          Từ chối
                        </button>
                      </div>
                    ) : (
                      <>
                        {canCancel && r.requestedBy === userId && (
                          <button type="button" className={buttonClass.ghost} disabled={busy} onClick={() => run(() => cancelExtension(projectId, taskId, r.id), 'Không hủy được yêu cầu')}>
                            Hủy yêu cầu
                          </button>
                        )}
                        {canDecide && r.requestedBy !== userId && (
                          <>
                            <button type="button" className={buttonClass.neutral} onClick={() => setRejecting({ id: r.id, reason: '' })}>
                              Từ chối
                            </button>
                            <button
                              type="button"
                              className={buttonClass.primary}
                              disabled={busy}
                              onClick={() => run(() => decideExtension(projectId, taskId, r.id, { decision: 'APPROVED' }), 'Không duyệt được yêu cầu')}
                            >
                              Duyệt gia hạn
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <InlineError message={error} />
    </WidgetSection>
  );
}
