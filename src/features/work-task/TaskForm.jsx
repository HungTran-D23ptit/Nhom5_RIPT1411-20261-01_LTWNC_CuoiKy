import { cloneElement, useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { PlaneDatePicker } from 'app/pages/projects/components/PlaneDatePicker';
import { PlaneStatusIcon } from 'app/pages/projects/components/PlaneStatusIcon';
import { PlanePriorityIcon } from 'app/pages/projects/components/PlanePriorityIcon';
import PlaneAvatar from 'app/pages/projects/components/PlaneAvatar';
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
      toast.success(creating ? 'Đã tạo công việc' : 'Đã cập nhật công việc');
      if (mounted.current) onSaved(saved);
    } catch (failure) {
      if (!mounted.current) return;
      const status = errorStatus(failure);
      const code = errorCode(failure);
      const ambiguous = !status || status === 408 || status >= 500;
      const message = kanbanErrorMessage(failure);
      const fullMessage = base || !committed ? message : `Đã tạo ${committed.code || 'công việc'}. Phần còn lại chưa được lưu. ${message}`;
      setError(fullMessage);
      toast.error(fullMessage);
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

  const field = (name, control, required = false) => {
    const fieldError = attempted && validations[name];
    const errorId = `${id}-${name}-error`;
    return <div className="space-y-1.5">
      <div className="flex items-center">
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor={`${id}-${name}`}>
          {fieldNames[name]}
        </label>
        {required && <span className="ml-0.5 text-xs font-medium text-rose-500" aria-hidden="true">*</span>}
      </div>
      {fieldError ? cloneElement(control, { 'aria-describedby': errorId }) : control}
      {fieldError && <p id={errorId} className="text-xs text-rose-600 dark:text-rose-400" role="alert">{fieldError}</p>}
    </div>;
  };
  const input = (name, props = {}) => <input id={`${id}-${name}`} className={inputClass} value={draft[name]} aria-invalid={Boolean(attempted && validations[name])}
    onChange={(event) => set(name, event.target.value)} {...props} />;

  return <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
    <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
      {base && !initialTask && <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">Đã tạo {base.code || 'công việc'}. Có thể tiếp tục lưu phần còn lại.</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>}
      {conflict && <div className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
        <p className="font-medium">Công việc đã được tải lại từ phiên bản {conflict.latest.version}. Bản nháp của bạn vẫn còn.</p>
        {conflict.overlapping.length > 0 && <p>Các trường được sửa ở cả hai phiên gồm {conflict.overlapping.map((name) => fieldNames[name]).join(', ')}. Khi giữ bản nháp, hãy rà lại các trường này trước khi lưu.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} className={buttonClass} onClick={() => resolve(false)}>Dùng bản mới</button>
          <button type="button" disabled={busy} className={primaryClass} onClick={() => resolve(true)}>Giữ nội dung đã sửa</button>
        </div>
      </div>}
      {needsReload && !conflict && <button type="button" disabled={busy} className={buttonClass} onClick={async () => {
        working(true);
        try { await loadLatest(base); } finally { if (mounted.current) working(false); }
      }}>Tải lại phiên bản công việc</button>}
      {verifyCreate && <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        <p>Hãy kiểm tra danh sách công việc trước khi gửi lại. Máy chủ có thể đã tạo công việc dù phản hồi bị gián đoạn.</p>
        <button type="button" className={buttonClass} onClick={() => setVerifyCreate(false)}>Đã kiểm tra danh sách</button>
      </div>}
      <fieldset disabled={locked} className="space-y-4">
        {field('title', input('title', { maxLength: 200, readOnly: !editable, placeholder: 'Nhập tên công việc...' }), true)}
        {field('description', <textarea id={`${id}-description`} className={inputClass} rows={3} maxLength={4000} readOnly={!editable} placeholder="Mô tả chi tiết yêu cầu, phạm vi hoặc tiêu chí hoàn thành..." value={draft.description} onChange={(event) => set('description', event.target.value)} />)}
        <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="grid gap-3.5 sm:grid-cols-2">
            {field('columnId', <PlaneDropdown
              id={`${id}-columnId`}
              value={draft.columnId}
              onChange={(value) => set('columnId', value)}
              variant="select"
              showSearch={columnsForStatus.length > 5}
              disabled={locked || !editable || !columnsForStatus.length}
              dropdownWidth="w-full"
              triggerClassName="h-9 py-1.5 rounded-lg"
              options={[
                ...(!columnsForStatus.some(({ id: columnId }) => columnId === draft.columnId)
                  ? [{
                    value: draft.columnId,
                    label: STATUS_GROUPS[base?.status || 'TODO']?.label ?? base?.status ?? '',
                    icon: <span aria-hidden="true"><PlaneStatusIcon stateGroup={base?.status || 'TODO'} className="size-3.5" /></span>,
                  }]
                  : []),
                ...columnsForStatus.map((column) => ({
                  value: column.id,
                  label: `${column.title} · ${STATUS_GROUPS[column.statusGroup]?.label ?? column.statusGroup}`,
                  icon: <span aria-hidden="true"><PlaneStatusIcon columnId={column.id} stateGroup={column.statusGroup} className="size-3.5" /></span>,
                })),
              ]}
            />)}
            {field('priority', <PlaneDropdown
              id={`${id}-priority`}
              value={draft.priority}
              onChange={(value) => set('priority', value)}
              variant="select"
              showSearch={false}
              disabled={locked || !canSchedule}
              dropdownWidth="w-full"
              triggerClassName="h-9 py-1.5 rounded-lg"
              options={Object.entries(priorities).map(([value, label]) => ({
                value,
                label,
                icon: <span aria-hidden="true"><PlanePriorityIcon priority={value} className="size-3.5" /></span>,
              }))}
            />)}
            {field('startDate', <PlaneDatePicker
              id={`${id}-startDate`}
              value={draft.startDate}
              onChange={(value) => set('startDate', value || '')}
              disabled={locked || !canSchedule}
              placeholder="Chọn ngày bắt đầu"
              triggerClassName="h-9 py-1.5 rounded-lg"
            />)}
            {field('dueDate', <PlaneDatePicker
              id={`${id}-dueDate`}
              value={draft.dueDate}
              onChange={(value) => set('dueDate', value || '')}
              disabled={locked || !creating}
              placeholder="Chọn hạn hoàn thành"
              align="right"
              triggerClassName="h-9 py-1.5 rounded-lg"
            />, creating)}
          </div>
          {field('assigneeId', creating && role === 'OWNER' ? <PlaneDropdown
            id={`${id}-assigneeId`}
            value={draft.assigneeId}
            onChange={(value) => set('assigneeId', value)}
            variant="select"
            showSearch={options.length > 5}
            searchPlaceholder="Tìm thành viên..."
            disabled={locked}
            dropdownWidth="w-full"
            triggerClassName="h-9 py-1.5 rounded-lg"
            options={[
              ...(!options.some(({ id: personId }) => personId === currentUser.id)
                ? [{
                  value: currentUser.id,
                  label: currentUser.name || 'Bạn',
                  icon: <span aria-hidden="true"><PlaneAvatar name={currentUser.name || 'Bạn'} avatar={currentUser.avatar} size="w-5 h-5" textSize="text-[9px]" /></span>,
                }]
                : []),
              ...options.map((person) => ({
                value: person.id,
                label: person.name,
                sublabel: person.email && person.email !== person.name ? person.email : undefined,
                icon: <span aria-hidden="true"><PlaneAvatar name={person.name} avatar={person.avatar} size="w-5 h-5" textSize="text-[9px]" /></span>,
              })),
            ]}
          /> : <input id={`${id}-assigneeId`} className={inputClass} value={(creating ? currentUser.name : assigneeLabel) || 'Chưa giao'} readOnly />)}
        </div>
        <TaskLabelPicker labels={labels} selected={draft.labelIds} unavailable={unavailableLabels} status={labelsStatus}
          error={project.labelsError} disabled={!canSetLabels} onChange={(ids) => set('labelIds', [...new Set(ids)])}
          onRetry={project.refreshLabels} />
        {labelsChanged && !canSetLabels && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">Bạn không còn quyền lưu thay đổi nhãn.</p>}
        <section className="space-y-2" aria-label="Phụ thuộc">
          <h3 className="text-xs font-medium text-slate-600 dark:text-slate-300">Phụ thuộc</h3>
          <TaskDependencies projectId={projectId} taskId={base?.id} version={base?.version} ids={draft.dependsOnTaskIds}
            onChange={(creating && editable) || permissions.dependencies ? (ids) => set('dependsOnTaskIds', ids) : undefined} disabled={locked} />
        </section>
      </fieldset>
    </div>
    <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-3 dark:border-slate-800 dark:bg-[#0f172a] sm:px-6">
      <button type="button" disabled={busy} onClick={() => onCancel(conflict?.latest ?? base)} className={buttonClass}>{base && !initialTask ? 'Xem công việc đã tạo' : 'Hủy'}</button>
      {(editable || permissions.dependencies) && <button type="submit" disabled={locked || labelsBlocked} className={primaryClass}>{busy ? 'Đang lưu…' : creating ? 'Tạo công việc' : 'Lưu thay đổi'}</button>}
    </div>
  </form>;
}
