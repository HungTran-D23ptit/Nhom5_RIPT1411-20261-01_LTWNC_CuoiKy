import { getProjectTaskHistoryApi } from 'api/board.api';
import { STATUS_GROUPS, taskCalendarDay } from 'src/features/kanban/constants';
import { kanbanErrorMessage } from 'src/features/kanban/errors';
import { taskDateTime } from './taskFields';
import { buttonClass } from './TaskDependencies';
import { useTaskFeed } from './useTaskFeed';

const actions = {
  CREATED: 'Tạo công việc', UPDATED: 'Cập nhật công việc', ASSIGNED: 'Giao việc', REASSIGNED: 'Bàn giao',
  RESULT_SUBMITTED: 'Nộp kết quả', RESULT_APPROVED: 'Duyệt kết quả',
  RESULT_REJECTED: 'Yêu cầu sửa kết quả', RESULT_CHANGES_REQUESTED: 'Yêu cầu sửa kết quả',
  DELETED: 'Xóa công việc', REOPENED: 'Mở lại công việc', KANBAN_MOVED: 'Chuyển trạng thái hoặc vị trí',
  CHECKLIST_ITEM_ADDED: 'Thêm mục checklist', CHECKLIST_ITEM_UPDATED: 'Sửa mục checklist',
  CHECKLIST_ITEM_TOGGLED: 'Đổi trạng thái mục checklist', CHECKLIST_ITEM_DELETED: 'Xóa mục checklist',
  LABELS_UPDATED: 'Cập nhật nhãn công việc', LABEL_REMOVED: 'Gỡ nhãn đã xóa khỏi dự án',
};

function dateLabel(value) {
  const date = value && taskCalendarDay(value);
  return date ? date.split('-').reverse().join('/') : 'Chưa đặt';
}

function describeIds(value, names, empty) {
  return [value].flat().filter(Boolean).map((id) => names.get(id) || id).join(', ') || empty;
}

function checklistChanges(change) {
  const before = new Map((Array.isArray(change.before) ? change.before : []).map((item) => [item.id, item]));
  const after = new Map((Array.isArray(change.after) ? change.after : []).map((item) => [item.id, item]));
  const rows = [];
  for (const [id, item] of after) {
    const previous = before.get(id);
    if (!previous) {
      rows.push({ key: `${id}:add`, text: `Thêm mục ${item.title}` });
      continue;
    }
    if (previous.title !== item.title) rows.push({ key: `${id}:title`, text: `${previous.title} → ${item.title}` });
    if (Boolean(previous.completed) !== Boolean(item.completed)) {
      const transition = item.completed ? 'Chưa xong → Đã xong' : 'Đã xong → Chưa xong';
      rows.push({ key: `${id}:completed`, text: `${item.title} · ${transition}` });
    }
  }
  for (const [id, item] of before) {
    if (!after.has(id)) rows.push({ key: `${id}:remove`, text: `Xóa mục ${item.title}` });
  }
  return rows;
}

function dependencyChanges(change, taskNames) {
  const before = new Set(Array.isArray(change.before) ? change.before : []);
  const after = new Set(Array.isArray(change.after) ? change.after : []);
  const added = [...after].filter((id) => !before.has(id));
  const removed = [...before].filter((id) => !after.has(id));
  return [
    ...added.map((id) => ({ key: `${id}:add`, text: `Thêm tiền đề ${taskNames.get(id) || id}` })),
    ...removed.map((id) => ({ key: `${id}:remove`, text: `Gỡ tiền đề ${taskNames.get(id) || id}` })),
  ];
}

function HistoryChanges({ changes, names, taskNames, columnNames }) {
  if (!changes) return null;
  const rows = [];
  const addChange = (key, label, change, format) => {
    if (change) rows.push({ key, label, text: `${format(change.before)} → ${format(change.after)}` });
  };

  addChange('status', 'Trạng thái', changes.status, (value) => STATUS_GROUPS[value]?.label ?? value ?? 'Chưa đặt');
  if (!changes.status) {
    addChange('column', 'Cột', changes.columnId, (id) => columnNames.get(id) || id || 'Chưa đặt');
    addChange('position', 'Vị trí', changes.position, (value) => value ?? 'Chưa đặt');
  }
  addChange('deadline', 'Hạn hoàn thành', changes.dueDate, dateLabel);
  addChange('assignee', 'Người phụ trách', changes.assignees ?? changes.assigneeIds ?? changes.assigneeId,
    (value) => describeIds(value, names, 'Chưa giao'));
  if (changes.checklistItems) rows.push(...checklistChanges(changes.checklistItems).map((row) => ({ ...row, label: 'Checklist' })));
  if (changes.dependsOnTaskIds) rows.push(...dependencyChanges(changes.dependsOnTaskIds, taskNames).map((row) => ({ ...row, label: 'Phụ thuộc' })));

  return rows.length > 0 && <dl className="space-y-1 text-sm">
    {rows.map(({ key, label, text }) => <div key={key} className="flex flex-wrap gap-x-2">
      <dt className="text-slate-600 dark:text-slate-400">{label}</dt>
      <dd className="min-w-0 break-words">{text}</dd>
    </div>)}
  </dl>;
}

export function TaskHistory({ projectId, task, members, issues = [], columns = [] }) {
  const feed = useTaskFeed(getProjectTaskHistoryApi, projectId, task.id, 'version');
  const names = new Map(members.map(({ id, name }) => [id, name]));
  const taskNames = new Map(issues.map(({ id, key, title }) => [id, [key, title].filter(Boolean).join(' · ')]));
  const columnNames = new Map(columns.map(({ id, title }) => [id, title]));

  return <section aria-label="Lịch sử công việc" className="space-y-3">
    {feed.items.length > 0 && <ol className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
      {feed.items.map((entry) => <li key={entry.version} className="space-y-2 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">{actions[entry.action] || entry.action || 'Thay đổi công việc'}</p>
          {entry.occurredAt && <time className="text-xs text-slate-500 dark:text-slate-400" dateTime={entry.occurredAt}>
            {taskDateTime(entry.occurredAt)}
          </time>}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{names.get(entry.actorId) || entry.actorId || 'Không rõ người thực hiện'}</p>
        <HistoryChanges changes={entry.changes} names={names} taskNames={taskNames} columnNames={columnNames} />
        {entry.reason && <p className="whitespace-pre-wrap break-words text-sm">{entry.reason}</p>}
      </li>)}
    </ol>}
    {feed.loading && <p role="status" className="text-sm text-slate-500">Đang tải lịch sử…</p>}
    {feed.error && <div role="alert" className="text-sm text-red-600 dark:text-red-400">
      {kanbanErrorMessage(feed.error, 'Bạn không có quyền xem lịch sử công việc.')}{' '}
      <button type="button" className="underline" onClick={feed.retry}>Thử lại</button>
    </div>}
    {!feed.loading && !feed.error && feed.items.length === 0 && <p className="text-sm text-slate-500">Chưa có lịch sử thay đổi.</p>}
    {feed.hasMore && <button type="button" className={buttonClass} onClick={feed.loadMore}>Tải thêm lịch sử</button>}
  </section>;
}
