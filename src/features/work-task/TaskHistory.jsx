import { useEffect, useState } from 'react';
import { getProjectTaskHistoryApi } from 'api/board.api';
import { kanbanErrorMessage } from 'src/features/kanban/errors';
import { unwrapData } from 'src/features/shared/types/api';
import { taskDateTime } from './taskFields';
import { buttonClass } from './TaskDependencies';

const actions = {
  CREATED: 'Tạo công việc', UPDATED: 'Cập nhật công việc', ASSIGNED: 'Giao việc', REASSIGNED: 'Bàn giao',
  RESULT_SUBMITTED: 'Nộp kết quả', RESULT_APPROVED: 'Duyệt kết quả', RESULT_REJECTED: 'Yêu cầu sửa kết quả',
  REOPENED: 'Mở lại công việc', KANBAN_MOVED: 'Chuyển trạng thái hoặc vị trí',
};

function handoff(entry, names) {
  if (!['CREATED', 'ASSIGNED', 'REASSIGNED'].includes(entry.action)) return null;
  const change = entry.changes?.assignees ?? entry.changes?.assigneeId;
  if (!change) return null;
  const describe = (value) => [value].flat().filter(Boolean).map((id) => names.get(id) || id).join(', ') || 'Chưa giao';
  return <p className="text-sm">{entry.action === 'CREATED' ? `Giao cho ${describe(change.after)}` : `${describe(change.before)} → ${describe(change.after)}`}</p>;
}

export function TaskHistory({ projectId, task, members }) {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const names = new Map(members.map(({ id, name }) => [id, name]));
  const current = result?.page === page && result.attempt === attempt;

  useEffect(() => {
    const controller = new AbortController();
    getProjectTaskHistoryApi(projectId, task.id, { page, limit: 20 }, { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      const { items, meta } = unwrapData(data);
      setResult((previous) => {
        const unique = new Map((page === 1 ? [] : previous?.items ?? []).map((entry) => [entry.version, entry]));
        for (const entry of items) unique.set(entry.version, entry);
        return { page, attempt, items: [...unique.values()].sort((a, b) => b.version - a.version), meta };
      });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult((previous) => ({ ...previous, page, attempt, error }));
    });
    return () => controller.abort();
  }, [projectId, task.id, page, attempt]);

  return <section aria-label="Lịch sử công việc" className="space-y-3">
    <h3 className="font-semibold">Lịch sử công việc</h3>
    {result?.items?.length > 0 && <ol className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
      {result.items.map((entry) => <li key={entry.version} className="space-y-1 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium">{actions[entry.action] || entry.action}</span>
          <time className="text-xs text-slate-500 dark:text-slate-400" dateTime={entry.occurredAt}>{taskDateTime(entry.occurredAt)}</time>
        </div>
        {handoff(entry, names)}
        <p className="text-xs text-slate-500 dark:text-slate-400">{names.get(entry.actorId) || entry.actorId}</p>
        {entry.reason && <p className="whitespace-pre-wrap break-words text-sm">{entry.reason}</p>}
      </li>)}
    </ol>}
    {!current && <p role="status" className="text-sm text-slate-500">Đang tải lịch sử…</p>}
    {current && result.error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{kanbanErrorMessage(result.error)} <button type="button" className="underline" onClick={() => setAttempt(attempt + 1)}>Thử lại</button></p>}
    {current && !result.error && !result.items.length && <p className="text-sm text-slate-500">Chưa có lịch sử thay đổi.</p>}
    {current && !result.error && page < result.meta?.totalPages && <button type="button" className={buttonClass} onClick={() => setPage(page + 1)}>Tải thêm lịch sử</button>}
  </section>;
}
