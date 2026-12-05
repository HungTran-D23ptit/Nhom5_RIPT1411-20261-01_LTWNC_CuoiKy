import { useCallback, useEffect, useState } from 'react';
import { getDependencies, removeDependency, setDependencies, workErrorMessage } from 'api/work';
import { PlaneStatusIcon } from '../PlaneStatusIcon';
import { PlaneDropdown } from '../PlaneDropdown';
import { buttonClass, inputClass, STATUS_GROUP, STATUS_LABEL } from './format';
import { Badge, EmptyText, InlineError, ListRow, WidgetSection } from './ui';
import { CloseIcon, PlusIcon } from './icons';

const STATE = {
  DONE: { tone: 'success', text: 'Đã xong' },
  PENDING: { tone: 'warning', text: 'Chưa xong' },
  DELETED: { tone: 'danger', text: 'Đã xóa' },
  MISSING: { tone: 'danger', text: 'Không tồn tại' },
};

function TaskLine({ title, status, children }) {
  return (
    <ListRow>
      <PlaneStatusIcon stateGroup={STATUS_GROUP[status] || 'backlog'} className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-xs text-[#0f172a] dark:text-[#f8fafc]">{title}</span>
      {status && <span className="shrink-0 text-[11px] text-[#94a3b8]">{STATUS_LABEL[status] || status}</span>}
      {children}
    </ListRow>
  );
}

/**
 * Mục 41–42 — Quan hệ phụ thuộc, hiển thị theo kiểu "Relations" của Plane:
 * nhóm "Bị chặn bởi" (task tiền đề) và "Đang chặn" (task chờ task này).
 */
export default function DependencySection({ projectId, taskId, taskOptions = [], isOpen, onToggle, adding, setAdding, onChanged }) {
  const [view, setView] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDependencies(projectId, taskId);
      setView(res.data);
      setError('');
    } catch (err) {
      setError(workErrorMessage(err, 'Không tải được thông tin phụ thuộc'));
    } finally {
      setLoading(false);
    }
  }, [projectId, taskId]);

  useEffect(() => {
    load();
  }, [load]);

  const currentIds = view?.prerequisites.map((p) => p.taskId) || [];
  const candidates = taskOptions.filter((t) => t.id !== taskId && !currentIds.includes(t.id));

  const apply = async (action, fallback) => {
    setBusy(true);
    setError('');
    try {
      const res = await action();
      setView(res.data);
      setSelected('');
      setAdding(false);
      onChanged?.();
    } catch (err) {
      setError(workErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const add = (e) => {
    e.preventDefault();
    const id = selected.trim();
    if (id) apply(() => setDependencies(projectId, taskId, [...currentIds, id]), 'Không thêm được task tiền đề');
  };

  const count = (view?.prerequisites.length || 0) + (view?.dependents.length || 0);

  return (
    <WidgetSection
      title="Phụ thuộc"
      count={count}
      isOpen={isOpen}
      onToggle={onToggle}
      accessory={view?.blocked && <Badge tone="danger">Bị chặn</Badge>}
      actions={
        <button type="button" className={buttonClass.icon} aria-label="Thêm task tiền đề" onClick={() => setAdding(!adding)}>
          <PlusIcon />
        </button>
      }
    >
      {adding && (
        <form onSubmit={add} className="mb-3 flex gap-2">
          {taskOptions.length ? (
            <PlaneDropdown
              value={selected}
              onChange={setSelected}
              variant="select"
              ariaLabel="Chọn task tiền đề"
              placeholder="Chọn task tiền đề…"
              searchPlaceholder="Tìm công việc..."
              className="min-w-0 flex-1"
              dropdownWidth="w-full min-w-[240px]"
              triggerClassName="h-8 py-1 rounded-lg"
              options={candidates.map((t) => ({
                value: t.id,
                label: t.key ? `${t.key} · ${t.title}` : t.title,
                badge: t.key || undefined,
              }))}
            />
          ) : (
            <input className={inputClass} placeholder="ID task tiền đề" value={selected} onChange={(e) => setSelected(e.target.value)} aria-label="ID task tiền đề" />
          )}
          <button type="submit" className={buttonClass.primary} disabled={busy || !selected.trim()}>
            Thêm
          </button>
          <button type="button" className={buttonClass.neutral} onClick={() => setAdding(false)}>
            Hủy
          </button>
        </form>
      )}

      {loading ? (
        <EmptyText>Đang tải…</EmptyText>
      ) : count === 0 ? (
        <EmptyText>Chưa có quan hệ phụ thuộc. Bấm + để thêm task tiền đề.</EmptyText>
      ) : (
        <div className="space-y-3">
          {view.prerequisites.length > 0 && (
            <div>
              <div className="mb-1 flex items-center gap-2 px-1.5">
                <Badge tone="danger">Bị chặn bởi</Badge>
                {view.blocked && <span className="text-[11px] text-[#94a3b8]">Còn {view.blockingTaskIds.length} task chưa xong — chưa nộp kết quả được</span>}
              </div>
              {view.prerequisites.map((p) => {
                const state = STATE[p.state] || STATE.PENDING;
                return (
                  <TaskLine key={p.taskId} title={p.title || p.taskId} status={p.status}>
                    <Badge tone={state.tone}>{state.text}</Badge>
                    <button
                      type="button"
                      className={`${buttonClass.icon} opacity-0 group-hover:opacity-100 focus:opacity-100`}
                      disabled={busy}
                      aria-label={`Bỏ tiền đề ${p.title || p.taskId}`}
                      onClick={() => apply(() => removeDependency(projectId, taskId, p.taskId), 'Không bỏ được task tiền đề')}
                    >
                      <CloseIcon className="size-3" />
                    </button>
                  </TaskLine>
                );
              })}
            </div>
          )}
          {view.dependents.length > 0 && (
            <div>
              <div className="mb-1 px-1.5">
                <Badge tone="warning">Đang chặn</Badge>
              </div>
              {view.dependents.map((d) => (
                <TaskLine key={d.taskId} title={d.title || d.taskId} status={d.status} />
              ))}
            </div>
          )}
        </div>
      )}
      <InlineError message={error} />
    </WidgetSection>
  );
}
