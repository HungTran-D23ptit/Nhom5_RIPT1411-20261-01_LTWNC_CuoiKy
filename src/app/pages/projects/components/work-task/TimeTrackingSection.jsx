import { useCallback, useEffect, useState } from 'react';
import { deleteTimeEntry, listTimeEntries, startTimer, stopTimer, workErrorMessage } from 'api/work';
import { buttonClass, formatClock, formatDateTime, formatDuration, inputClass } from './format';
import { EmptyText, InlineError, ListRow, PropertyChip, WidgetSection } from './ui';
import { ClockIcon, CloseIcon, PlayIcon, StopIcon } from './icons';

/** Mục 40 — Bấm giờ: bắt đầu/dừng, danh sách phiên, tổng thời gian theo người. */
export default function TimeTrackingSection({ projectId, taskId, userId, memberName, isOpen, onToggle, onChanged }) {
  const [data, setData] = useState({ items: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listTimeEntries(projectId, taskId, { limit: 10 });
      setData({ items: res.data.items || [], summary: res.data.summary || null });
      setError('');
    } catch (err) {
      setError(workErrorMessage(err, 'Không tải được danh sách phiên bấm giờ'));
    } finally {
      setLoading(false);
    }
  }, [projectId, taskId]);

  useEffect(() => {
    load();
  }, [load]);

  const myRunning = data.items.find((entry) => entry.running && entry.userId === userId) || null;

  useEffect(() => {
    if (!myRunning) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [myRunning]);

  const run = async (action, fallback) => {
    setBusy(true);
    setError('');
    try {
      await action();
      setNote('');
      await load();
      onChanged?.();
    } catch (err) {
      setError(workErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const liveSeconds = myRunning ? Math.max(0, Math.floor((now - new Date(myRunning.startedAt).getTime()) / 1000)) : 0;

  const timerButton = myRunning ? (
    <button
      type="button"
      className="inline-flex h-6 items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-2 text-[11px] font-medium tabular-nums text-[#0f172a] hover:bg-[#f1f5f9] disabled:opacity-50 dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc] dark:hover:bg-[#1e293b]"
      disabled={busy}
      onClick={() => run(() => stopTimer(projectId, taskId, note.trim() || undefined), 'Không dừng được phiên bấm giờ')}
    >
      <span className="text-[#ef4444]">
        <StopIcon />
      </span>
      Dừng · {formatClock(liveSeconds)}
    </button>
  ) : (
    <button
      type="button"
      className="inline-flex h-6 items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-2 text-[11px] font-medium text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a] disabled:opacity-50 dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] dark:hover:bg-[#1e293b]"
      disabled={busy}
      onClick={() => run(() => startTimer(projectId, taskId, note.trim() || undefined), 'Không bắt đầu được phiên bấm giờ')}
    >
      <span className="text-[#3f76ff]">
        <PlayIcon />
      </span>
      Bắt đầu
    </button>
  );

  return (
    <WidgetSection
      title="Thời gian làm việc"
      count={data.summary?.entryCount || 0}
      isOpen={isOpen}
      onToggle={onToggle}
      accessory={
        <span className="ml-1 flex items-center gap-1.5">
          {data.summary?.totalSeconds > 0 && <PropertyChip title="Tổng thời gian đã ghi">
              <ClockIcon className="size-3" />
              {formatDuration(data.summary.totalSeconds)}
            </PropertyChip>}
          {timerButton}
        </span>
      }
    >
      <input
        className={inputClass}
        placeholder={myRunning ? 'Ghi chú cho phiên đang chạy (lưu khi dừng)' : 'Ghi chú cho phiên mới (không bắt buộc)'}
        maxLength={500}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        aria-label="Ghi chú phiên bấm giờ"
      />
      <InlineError message={error} />

      {data.summary?.byUser?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {data.summary.byUser.map((row) => (
            <PropertyChip key={row.userId} title={row.running ? 'Đang bấm giờ' : undefined}>
              {row.running && <span className="size-1.5 rounded-full bg-[#10b981]" aria-hidden="true" />}
              {memberName(row.userId)} · <span className="font-medium text-[#0f172a] dark:text-[#f8fafc]">{formatDuration(row.totalSeconds)}</span>
            </PropertyChip>
          ))}
        </div>
      )}

      <div className="mt-2">
        {loading ? (
          <EmptyText>Đang tải…</EmptyText>
        ) : data.items.length === 0 ? (
          <EmptyText>Chưa có phiên bấm giờ nào.</EmptyText>
        ) : (
          data.items.map((entry) => (
            <ListRow key={entry.id}>
              <span className={`size-1.5 shrink-0 rounded-full ${entry.running ? 'bg-[#10b981]' : 'bg-[#cbd5e1] dark:bg-[#334155]'}`} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-xs text-[#0f172a] dark:text-[#f8fafc]">
                {memberName(entry.userId)}
                {entry.note && <span className="text-[#64748b]"> · {entry.note}</span>}
              </span>
              <span className="shrink-0 text-[11px] text-[#94a3b8]">{formatDateTime(entry.startedAt)}</span>
              <span className={`w-16 shrink-0 text-right text-xs tabular-nums ${entry.running ? 'text-[#10b981]' : 'text-[#334155] dark:text-[#cbd5e1]'}`}>
                {entry.running ? 'đang chạy' : formatDuration(entry.durationSeconds)}
              </span>
              {!entry.running && entry.userId === userId ? (
                <button
                  type="button"
                  className={`${buttonClass.icon} opacity-0 group-hover:opacity-100 focus:opacity-100`}
                  disabled={busy}
                  aria-label="Xóa phiên bấm giờ"
                  onClick={() => run(() => deleteTimeEntry(projectId, taskId, entry.id), 'Không xóa được phiên')}
                >
                  <CloseIcon className="size-3" />
                </button>
              ) : (
                <span className="size-6 shrink-0" />
              )}
            </ListRow>
          ))
        )}
      </div>
    </WidgetSection>
  );
}
