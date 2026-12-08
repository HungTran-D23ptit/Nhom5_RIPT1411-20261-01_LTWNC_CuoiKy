import { taskCalendarDay } from 'src/features/kanban/constants';

export const priorities = {
  NONE: 'Không ưu tiên', LOW: 'Thấp', MEDIUM: 'Trung bình', HIGH: 'Cao', URGENT: 'Khẩn cấp',
};

export const fieldNames = {
  title: 'Tên công việc', description: 'Mô tả', priority: 'Ưu tiên', startDate: 'Ngày bắt đầu',
  dueDate: 'Hạn hoàn thành', assigneeId: 'Người phụ trách', columnId: 'Trạng thái',
  labelIds: 'Nhãn', dependsOnTaskIds: 'Phụ thuộc',
};

export const assigneeIds = (task) => [...new Set([task?.assigneeId, ...(task?.assigneeIds ?? [])].filter(Boolean))];
export const eligibleAssignees = (members) => members.filter(({ role }) => ['OWNER', 'MEMBER'].includes(role));
export const normalizePriority = (value) => {
  const key = String(value ?? '').toUpperCase();
  return Object.hasOwn(priorities, key) ? key : 'MEDIUM';
};

export function taskPermissions(task, { role, currentUser, canWriteTasks, canEditChecklist, projectIsActive, isReadOnly, isManagingColumns }) {
  const userId = currentUser?.id;
  const owner = role === 'OWNER';
  const member = role === 'MEMBER';
  const ids = assigneeIds(task);
  const assigned = Boolean(userId && ids.includes(userId));
  const ownUnassigned = Boolean(userId && !ids.length && task?.createdBy === userId);
  const editable = !isReadOnly && !isManagingColumns && ['TODO', 'IN_PROGRESS'].includes(task?.status);
  const taskEditor = owner || (member && (assigned || ownUnassigned));
  const edit = Boolean(canWriteTasks && editable && taskEditor);
  return {
    edit,
    editPriority: edit && owner,
    checklist: Boolean(canEditChecklist && editable && taskEditor),
    labels: edit && projectIsActive !== false,
    assign: Boolean(canWriteTasks && editable && owner),
    claim: Boolean(canWriteTasks && editable && member && ownUnassigned),
    dependencies: Boolean(canWriteTasks && task && !isReadOnly && !isManagingColumns && (owner || (member && assigned))),
  };
}

export function taskFields(task, defaults = {}) {
  return {
    title: task?.title ?? '', description: task?.description ?? '',
    priority: normalizePriority(task?.priority),
    startDate: task ? (task.startDate ? taskCalendarDay(task.startDate) : '') : taskCalendarDay(),
    dueDate: task?.dueDate ? taskCalendarDay(task.dueDate) : '',
    assigneeId: task ? task.assigneeId ?? '' : defaults.assigneeId ?? '',
    columnId: task ? task.columnId ?? '' : defaults.columnId ?? '',
    labelIds: task?.labelIds ?? [], dependsOnTaskIds: task?.dependsOnTaskIds ?? [],
  };
}

const validDay = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export function validateTaskFields(values, creating, checksStart) {
  const errors = {};
  if (!values.title.trim()) errors.title = 'Nhập tên công việc.';
  if (values.title.trim().length > 200) errors.title = 'Tên công việc tối đa 200 ký tự.';
  if (values.description.length > 4000) errors.description = 'Mô tả tối đa 4.000 ký tự.';
  if (checksStart && !validDay(values.startDate)) errors.startDate = 'Chọn ngày bắt đầu hợp lệ.';
  if (creating && !validDay(values.dueDate)) errors.dueDate = 'Chọn hạn hoàn thành hợp lệ.';
  if (checksStart && !errors.startDate && (!validDay(values.dueDate) || values.dueDate < values.startDate)) {
    errors[creating ? 'dueDate' : 'startDate'] ??= 'Hạn hoàn thành phải từ ngày bắt đầu trở đi.';
  }
  return errors;
}

export function sameField(first, second) {
  return Array.isArray(first) && Array.isArray(second)
    ? first.length === second.length && first.every((item) => second.includes(item))
    : first === second;
}

export function rebaseDraft(base, draft, latest) {
  const before = taskFields(base);
  const after = taskFields(latest);
  const values = { ...after };
  const overlapping = [];
  for (const field of Object.keys(values)) {
    if (sameField(before[field], draft[field])) continue;
    if (!sameField(before[field], after[field]) && !sameField(draft[field], after[field])) overlapping.push(field);
    values[field] = draft[field];
  }
  return { values, overlapping };
}

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
export function taskDateTime(value) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? dateTime.format(date) : '';
}
