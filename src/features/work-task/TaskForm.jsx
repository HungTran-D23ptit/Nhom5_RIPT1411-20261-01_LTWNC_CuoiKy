import { cloneElement, useEffect, useId, useRef, useState } from 'react';
import { errorCode, errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { STATUS_GROUPS } from 'src/features/kanban/constants';
import { assigneeIds, eligibleAssignees, fieldNames, priorities, rebaseDraft, sameField, taskFields, taskPermissions, validateTaskFields } from './taskFields';
import { readTask, saveTaskDraft } from './taskRequests';
import { buttonClass, inputClass, primaryClass, TaskDependencies } from './TaskDependencies';
import { TaskLabelPicker, taskLabelLimit } from './TaskLabelPicker';

export function TaskForm({ projectId, initialTask, project, onSaved, onCommitted, onCancel, onBusyChange }) {
  const { currentUser, role, columns, members, labels, createDefaultColumnId } = project;
  const id = useId();
  const pending = useRef(false);
  const mounted = useRef(false);
  const [base, setBase] = useState(initialTask);
  const [draft, setDraft] = useState(() => taskFields(initialTask, { assigneeId: currentUser.id, columnId: createDefaultColumnId }));
  const [busy, setBusy] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(null);
  const [needsReload, setNeedsReload] = useState(false);
  const [verifyCreate, setVerifyCreate] = useState(false);
  const creating = !base;
  const permissions = taskPermissions(base, project);
  const editable = creating ? project.canCreateTasks && !project.isManagingColumns : permissions.edit;
  const canSchedule = creating ? editable : permissions.editPriority;
  const canSetLabels = creating ? editable && project.canWriteTasks && project.projectIsActive !== false : permissions.labels;
  const labelsStatus = project.labelsStatus ?? 'ready';
  const labelsChanged = !sameField(base?.labelIds ?? [], draft.labelIds);
  const unavailableLabels = labelsStatus === 'ready' ? draft.labelIds.filter((id) => !labels.some((label) => label.id === id)) : [];
  const labelsBlocked = labelsChanged && (!canSetLabels || labelsStatus !== 'ready' || unavailableLabels.length > 0 || draft.labelIds.length > taskLabelLimit);
  const checksStart = creating || (canSchedule && draft.startDate !== taskFields(base).startDate);
  const validations = editable ? validateTaskFields(draft, creating, checksStart) : {};
  const options = eligibleAssignees(members);
  const columnsForStatus = columns.filter((column) => ['TODO', ...(!creating ? ['IN_PROGRESS'] : [])].includes(column.statusGroup));
  const assigneeLabel = assigneeIds(base).map((assignee) => members.find(({ id: personId }) => personId === assignee)?.name || assignee).join(', ');
  const set = (name, value) => setDraft((previous) => ({ ...previous, [name]: value }));
  const locked = busy || Boolean(conflict) || needsReload || verifyCreate;
  const working = (value) => { pending.current = value; setBusy(value); onBusyChange(value); };
  const lastRemovedLabel = project.lastRemovedLabel;
  const handledRemoval = useRef(null);
  const latestDraft = useRef(draft);
  latestDraft.current = draft;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!lastRemovedLabel || handledRemoval.current === lastRemovedLabel || busy || !base?.labelIds?.includes(lastRemovedLabel.id)) return;
    const controller = new AbortController();
    setNeedsReload(true);
    readTask(projectId, base.id, controller.signal).then((latest) => {
      if (controller.signal.aborted) return;
      handledRemoval.current = lastRemovedLabel;
      setConflict({ latest, ...rebaseDraft(base, latestDraft.current, latest) });
    }).catch((failure) => {
      if (controller.signal.aborted) return;
      handledRemoval.current = lastRemovedLabel;
      setError(kanbanErrorMessage(failure));
    });
    return () => controller.abort();
  }, [base, busy, lastRemovedLabel, projectId]);

  const loadLatest = async (original) => {
    try {
      const latest = await readTask(projectId, original.id);
      if (mounted.current) setConflict({ latest, ...rebaseDraft(original, draft, latest) });
    } catch (failure) {
      if (!mounted.current) return;
      setError(kanbanErrorMessage(failure));
      setNeedsReload(true);
    }
  };

  const resolve = (keepDraft) => {
    setBase(conflict.latest);
    setDraft(keepDraft ? conflict.values : taskFields(conflict.latest));
    setConflict(null);
    setNeedsReload(false);
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (pending.current || locked || labelsBlocked || !(editable || permissions.dependencies)) return;
    setAttempted(true);
    if (Object.keys(validations).length) return;
    working(true);
    setError('');
    let committed = base;
    try {
      const values = { ...draft, assigneeId: creating && role === 'MEMBER' ? currentUser.id : draft.assigneeId };
      if (creating && role === 'OWNER' && values.assigneeId !== currentUser.id && !options.some(({ id }) => id === values.assigneeId)) {
        setError('Chọn một thành viên đang hoạt động để giao công việc.');
        return;
      }
      const saved = await saveTaskDraft({ projectId, base, values, permissions, canSetLabels, columns, onCommit: (task) => { committed = task; } });
      if (mounted.current) onSaved(saved);
    } catch (failure) {
      if (!mounted.current) return;
      const status = errorStatus(failure);
      const code = errorCode(failure);
      const ambiguous = !status || status === 408 || status >= 500;
      const message = kanbanErrorMessage(failure);
      setError(base || !committed ? message : `Đã tạo ${committed.code || 'công việc'}. Phần còn lại chưa được lưu. ${message}`);
      if (committed !== base) { setBase(committed); onCommitted(committed); }
      if (labelsChanged && (status === 404 || code === 'TASK_VERSION_CONFLICT' || ambiguous)) void project.refreshLabels?.();
      if (['TASK_VERSION_CONFLICT', 'TASK_STATE_CONFLICT', 'PROJECT_NOT_ACTIVE'].includes(code) || status === 403 || status === 404 || ambiguous) {
        if (committed) {
          setNeedsReload(true);
          await loadLatest(committed);
        } else if (ambiguous) setVerifyCreate(true);
      }
      if (status === 403 || code === 'PROJECT_NOT_ACTIVE') project.reloadTaskAccess();
    } finally {
      if (mounted.current) working(false);
    }
  };

  const field = (name, control) => {
    const fieldError = attempted && validations[name];
    const errorId = `${id}-${name}-error`;
    return <div className="space-y-1 text-sm font-medium">
      <label className="block" htmlFor={`${id}-${name}`}>{fieldNames[name]}</label>
      {fieldError ? cloneElement(control, { 'aria-describedby': errorId }) : control}
      {fieldError && <p id={errorId} className="text-red-600 dark:text-red-400" role="alert">{fieldError}</p>}
    </div>;
  };
  const input = (name, props = {}) => <input id={`${id}-${name}`} className={inputClass} value={draft[name]} aria-invalid={Boolean(attempted && validations[name])}
    onChange={(event) => set(name, event.target.value)} {...props} />;

  return <form noValidate onSubmit={submit} className="space-y-5">
    {base && !initialTask && <p role="status" className="text-sm">Đã tạo {base.code || 'công việc'}. Có thể tiếp tục lưu phần còn lại.</p>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
    {conflict && <div className="space-y-2 rounded-lg border border-amber-300 p-3 text-sm">
      <p>Công việc đã được tải lại từ phiên bản {conflict.latest.version}. Bản nháp của bạn vẫn còn.</p>
      {conflict.overlapping.length > 0 && <p>Các trường được sửa ở cả hai phiên gồm {conflict.overlapping.map((name) => fieldNames[name]).join(', ')}. Khi giữ bản nháp, hãy rà lại các trường này trước khi lưu.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} className={buttonClass} onClick={() => resolve(false)}>Dùng bản mới</button>
        <button type="button" disabled={busy} className={buttonClass} onClick={() => resolve(true)}>Giữ nội dung đã sửa</button>
      </div>
    </div>}
    {needsReload && !conflict && <button type="button" disabled={busy} className={buttonClass} onClick={async () => {
      working(true);
      try { await loadLatest(base); } finally { if (mounted.current) working(false); }
    }}>Tải lại phiên bản công việc</button>}
    {verifyCreate && <div className="space-y-2 text-sm">
      <p>Hãy kiểm tra danh sách công việc trước khi gửi lại. Máy chủ có thể đã tạo công việc dù phản hồi bị gián đoạn.</p>
      <button type="button" className={buttonClass} onClick={() => setVerifyCreate(false)}>Đã kiểm tra danh sách</button>
    </div>}
    <fieldset disabled={locked} className="space-y-4">
      {field('title', input('title', { maxLength: 200, readOnly: !editable }))}
      {field('description', <textarea id={`${id}-description`} className={inputClass} rows={4} maxLength={4000} readOnly={!editable} value={draft.description} onChange={(event) => set('description', event.target.value)} />)}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('columnId', <select id={`${id}-columnId`} className={inputClass} disabled={!editable || !columnsForStatus.length} value={draft.columnId} onChange={(event) => set('columnId', event.target.value)}>
          {!columnsForStatus.some(({ id: columnId }) => columnId === draft.columnId) && <option value={draft.columnId}>{STATUS_GROUPS[base?.status || 'TODO']?.label ?? base?.status}</option>}
          {columnsForStatus.map((column) => <option key={column.id} value={column.id}>{column.title} · {STATUS_GROUPS[column.statusGroup]?.label}</option>)}
        </select>)}
        {field('priority', <select id={`${id}-priority`} className={inputClass} value={draft.priority} disabled={!canSchedule} onChange={(event) => set('priority', event.target.value)}>
          {Object.entries(priorities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>)}
        {field('startDate', input('startDate', { type: 'date', disabled: !canSchedule, max: draft.dueDate || undefined }))}
        {field('dueDate', input('dueDate', { type: 'date', disabled: !creating, min: draft.startDate || undefined }))}
      </div>
      {field('assigneeId', creating && role === 'OWNER' ? <select id={`${id}-assigneeId`} className={inputClass} value={draft.assigneeId} onChange={(event) => set('assigneeId', event.target.value)}>
        {!options.some(({ id: personId }) => personId === currentUser.id) && <option value={currentUser.id}>{currentUser.name || 'Bạn'}</option>}
        {options.map((person) => <option key={person.id} value={person.id}>{person.name}{person.email ? ` · ${person.email}` : ''}</option>)}
      </select> : <input id={`${id}-assigneeId`} className={inputClass} value={(creating ? currentUser.name : assigneeLabel) || 'Chưa giao'} readOnly />)}
      <TaskLabelPicker labels={labels} selected={draft.labelIds} unavailable={unavailableLabels} status={labelsStatus}
        error={project.labelsError} disabled={!canSetLabels} onChange={(ids) => set('labelIds', [...new Set(ids)])}
        onRetry={project.refreshLabels} />
      {labelsChanged && !canSetLabels && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Bạn không còn quyền lưu thay đổi nhãn.</p>}
      <section className="space-y-2" aria-label="Phụ thuộc">
        <h3 className="text-sm font-medium">Phụ thuộc</h3>
        <TaskDependencies projectId={projectId} taskId={base?.id} version={base?.version} ids={draft.dependsOnTaskIds}
          onChange={(creating && editable) || permissions.dependencies ? (ids) => set('dependsOnTaskIds', ids) : undefined} disabled={locked} />
      </section>
    </fieldset>
    <div className="flex justify-end gap-2">
      <button type="button" disabled={busy} onClick={() => onCancel(conflict?.latest ?? base)} className={buttonClass}>{base && !initialTask ? 'Xem công việc đã tạo' : 'Hủy'}</button>
      {(editable || permissions.dependencies) && <button type="submit" disabled={locked || labelsBlocked} className={primaryClass}>{busy ? 'Đang lưu…' : creating ? 'Tạo công việc' : 'Lưu thay đổi'}</button>}
    </div>
  </form>;
}
