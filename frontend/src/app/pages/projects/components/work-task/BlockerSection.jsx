import { useCallback, useEffect, useState } from 'react';
import { createBlocker, listTaskBlockers, resolveBlocker, workErrorMessage } from 'api/work';
import { unwrapData } from 'src/features/shared/types/api';
import { buttonClass, formatDateTime, inputClass } from './format';
import { Badge, EmptyText, InlineError, WidgetSection } from './ui';
import { CheckIcon, PlusIcon } from './icons';

export default function BlockerSection({ projectId, taskId, memberName, isOpen, onToggle, adding, setAdding, onChanged }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', description: '' });
  const [resolving, setResolving] = useState({ id: null, text: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listTaskBlockers(projectId, taskId, { limit: 50 });
      const payload = unwrapData(res.data) || {};
      const list = payload.items || [];
      setItems([...list.filter((b) => b.status === 'OPEN'), ...list.filter((b) => b.status !== 'OPEN')]);
      setError('');
    } catch (err) {
      setError(workErrorMessage(err, 'Không tải được danh sách blocker'));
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

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    run(
      () => createBlocker(projectId, taskId, { title: form.title.trim(), ...(form.description.trim() ? { description: form.description.trim() } : {}) }),
      'Không ghi nhận được blocker',
      () => {
        setForm({ title: '', description: '' });
        setAdding(false);
      },
    );
  };

  const openCount = items.filter((b) => b.status === 'OPEN').length;

  return (
    <WidgetSection
      title="Blocker"
      count={items.length}
      isOpen={isOpen}
      onToggle={onToggle}
      accessory={openCount > 0 && <Badge tone="danger">{openCount} đang mở</Badge>}
      actions={
        <button type="button" className={buttonClass.icon} aria-label="Báo blocker" onClick={() => setAdding(!adding)}>
          <PlusIcon />
        </button>
      }
    >
      {adding && (
        <form onSubmit={submit} className="mb-3 space-y-2 rounded-md border border-[#e2e8f0] p-2.5 dark:border-[#1e293b]">
          <input
            className="w-full bg-transparent text-sm font-medium text-[#0f172a] outline-none placeholder:text-[#94a3b8] dark:text-[#f8fafc]"
            placeholder="Đang vướng gì?"
            maxLength={200}
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            aria-label="Tiêu đề blocker"
          />
          <textarea
            className="min-h-[44px] w-full resize-y bg-transparent text-xs text-[#334155] outline-none placeholder:text-[#94a3b8] dark:text-[#cbd5e1]"
            placeholder="Mô tả thêm (không bắt buộc)"
            maxLength={2000}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            aria-label="Mô tả blocker"
          />
          <div className="flex justify-end gap-2">
            <button type="button" className={buttonClass.neutral} onClick={() => setAdding(false)}>
              Hủy
            </button>
            <button type="submit" className={buttonClass.primary} disabled={busy || !form.title.trim()}>
              Báo blocker
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <EmptyText>Đang tải…</EmptyText>
      ) : items.length === 0 ? (
        <EmptyText>Không có blocker nào.</EmptyText>
      ) : (
        <ul className="space-y-2">
          {items.map((b) => (
            <li key={b.id} className="rounded-md border border-[#e2e8f0] px-3 py-2 dark:border-[#1e293b]">
              <div className="flex items-start gap-2">
                <span className={`mt-1 size-2 shrink-0 rounded-full ${b.status === 'OPEN' ? 'bg-[#ef4444]' : 'bg-[#10b981]'}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#0f172a] dark:text-[#f8fafc]">{b.title}</p>
                  {b.description && <p className="mt-0.5 whitespace-pre-wrap text-xs text-[#64748b] dark:text-[#94a3b8]">{b.description}</p>}
                  <p className="mt-1 text-[11px] text-[#94a3b8]">
                    {memberName(b.createdBy)} báo lúc {formatDateTime(b.createdAt)}
                  </p>
                  {b.status === 'RESOLVED' && (
                    <p className="mt-1 text-[11px] text-[#475569] dark:text-[#94a3b8]">
                      Đã giải quyết: {b.resolution} — {memberName(b.resolvedBy)}, {formatDateTime(b.resolvedAt)}
                    </p>
                  )}
                  {b.status === 'OPEN' && resolving.id === b.id && (
                    <div className="mt-2 flex gap-2">
                      <input
                        className={inputClass}
                        placeholder="Đã giải quyết thế nào?"
                        maxLength={2000}
                        value={resolving.text}
                        onChange={(e) => setResolving({ id: b.id, text: e.target.value })}
                        aria-label="Cách giải quyết blocker"
                      />
                      <button type="button" className={buttonClass.neutral} onClick={() => setResolving({ id: null, text: '' })}>
                        Hủy
                      </button>
                      <button
                        type="button"
                        className={buttonClass.primary}
                        disabled={busy || !resolving.text.trim()}
                        onClick={() =>
                          run(() => resolveBlocker(projectId, taskId, b.id, resolving.text.trim()), 'Không cập nhật được blocker', () =>
                            setResolving({ id: null, text: '' }),
                          )
                        }
                      >
                        Lưu
                      </button>
                    </div>
                  )}
                </div>
                {b.status === 'OPEN' ? (
                  resolving.id !== b.id && (
                    <button type="button" className={buttonClass.ghost} onClick={() => setResolving({ id: b.id, text: '' })}>
                      <CheckIcon className="size-3" />
                      Giải quyết
                    </button>
                  )
                ) : (
                  <Badge tone="success">Đã xong</Badge>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <InlineError message={error} />
    </WidgetSection>
  );
}
