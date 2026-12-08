import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import {
  ArrowUturnLeftIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  LinkIcon,
  PencilSquareIcon,
  PlusCircleIcon,
  TrashIcon,
  UserPlusIcon,
  XMarkIcon,
} from '@heroicons/react/20/solid';
import { toast } from 'sonner';
import { taskCalendarDay, STATUS_GROUPS } from 'src/features/kanban/constants';
import { errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { PlaneStatusIcon } from 'app/pages/projects/components/PlaneStatusIcon';
import { PlanePriorityIcon } from 'app/pages/projects/components/PlanePriorityIcon';
import PlaneAvatar from 'app/pages/projects/components/PlaneAvatar';
import { TaskResultsPanel } from 'src/features/task-results/components/TaskResultsPanel';
import BlockerSection from 'app/pages/projects/components/work-task/BlockerSection';
import ExtensionSection from 'app/pages/projects/components/work-task/ExtensionSection';
import { assigneeIds, normalizePriority, priorities, taskDateTime, taskPermissions } from './taskFields';
import { readTask } from './taskRequests';
import { TaskAssignment } from './TaskAssignment';
import { TaskForm } from './TaskForm';
import { TaskHistory } from './TaskHistory';
import { TaskChecklist } from './TaskChecklist';
import { TaskComments } from './TaskComments';
import { TaskReopenForm } from './TaskReopenForm';
import { isCompletedTask } from './taskActionErrors';
import { buttonClass, primaryClass, TaskDependencies } from './TaskDependencies';

const modes = { 'side-peek': 'Xem nhanh', modal: 'Hộp thoại', 'full-screen': 'Toàn màn hình' };
const layoutClasses = {
  'side-peek': 'flex justify-end',
  modal: 'flex items-end justify-center sm:items-center sm:p-6',
  'full-screen': 'flex',
};
const panelClasses = (creating, mode) => {
  if (creating) return 'max-h-[90vh] w-full max-w-2xl rounded-t-2xl border border-slate-200/80 sm:rounded-2xl dark:border-slate-800';
  if (mode === 'side-peek') return 'h-full w-full max-w-2xl border-l border-slate-200/80 dark:border-slate-800';
  if (mode === 'full-screen') return 'h-full w-full';
  return 'max-h-[92vh] w-full max-w-5xl rounded-t-2xl border border-slate-200/80 sm:rounded-2xl dark:border-slate-800';
};

function DateValue({ value }) {
  const date = value && taskCalendarDay(value);
  return date ? <time dateTime={date}>{date.split('-').reverse().join('/')}</time> : <span className="text-slate-400 dark:text-slate-500">Chưa đặt</span>;
}

function TaskNotes({ task, projectId, project, busy, tab, onTabChange, onResultChanged, onTaskMissing }) {
  const [commentDraft, setCommentDraft] = useState('');
  return <section className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
    <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800" role="group" aria-label="Nội dung bổ sung">
      {[['comments', 'Bình luận'], ['history', 'Lịch sử'], ['results', 'Kết quả']].map(([id, label]) =>
        <button key={id} type="button" aria-pressed={tab === id} onClick={() => onTabChange(id)}
          className={`relative -mb-px cursor-pointer border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
            tab === id
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-200'
          }`}>{label}</button>)}
    </div>
    {tab === 'comments' && <TaskComments projectId={projectId} taskId={task.id} user={project.currentUser}
      members={project.members} canWrite={project.canCommentTasks} busy={busy} draft={commentDraft} onDraftChange={setCommentDraft}
      onAccessChanged={project.reloadTaskAccess} onTaskMissing={onTaskMissing} />}
    {tab === 'history' && <TaskHistory key={task.version} projectId={projectId} task={task} members={project.members}
      issues={project.issues} columns={project.columns} />}
    {tab === 'results' && <fieldset disabled={busy}>
      <TaskResultsPanel projectId={task.projectId || projectId} taskId={task.id}
        blocked={Boolean(task.blockedByTaskIds?.length)} onChanged={onResultChanged} />
    </fieldset>}
  </section>;
}

function TaskDetail({ initialTask, selection, projectId, project, viewMode, busy, onBusyChange, onTaskMissing }) {
  const [task, setTask] = useState(initialTask);
  const [mode, setMode] = useState(selection.taskAction ?? 'view');
  const [notesTab, setNotesTab] = useState('comments');
  const [extension, showExtension] = useState(false);
  const [addingExtension, setAddingExtension] = useState(false);
  const [blocker, showBlocker] = useState(false);
  const [addingBlocker, setAddingBlocker] = useState(false);
  const [refreshError, setRefreshError] = useState('');
  const permissions = taskPermissions(task, project);
  const lifecycleBusy = project.isManagingColumns || project.isPlacingTask || Boolean(project.taskDeletion);
  const memberMap = new Map(project.members.map((member) => [member.id, member]));
  const name = (id) => memberMap.get(id)?.name || id;
  const ids = assigneeIds(task);
  const assignedAt = taskDateTime(task.assignedAt);
  const initialSelection = project.activeModalIssue?.id === task.id ? project.activeModalIssue : selection;
  const statusGroup = isCompletedTask(task) ? 'DONE' : task.status;
  const normalizedPriority = normalizePriority(task.priority);
  const splitLayout = viewMode !== 'side-peek';

  const updateDetail = (updated) => {
    setTask((previous) => previous.version > updated.version ? previous : updated);
    if (initialSelection.id === updated.id) {
      project.setActiveModalIssue((previous) => previous?.id === updated.id && (!previous.projectId || previous.projectId === projectId) &&
        !(previous.version > updated.version) ? { ...previous, ...updated } : previous);
    }
  };
  const syncChecklist = (checklist, committed) => {
    project.rememberChecklist?.(task.id, checklist);
    if (committed) sync({ ...task, version: checklist.version });
  };
  const sync = (updated) => {
    updateDetail(updated);
    void project.refreshBoard();
  };
  const saved = (updated) => { sync(updated); setMode('view'); };
  const reopened = (updated) => {
    if (project.refreshTaskLifecycle(projectId) === false) return;
    updateDetail(updated);
    setMode('view');
    const affected = updated.affectedTaskIds?.length ?? 0;
    toast.success(affected ? `Đã mở lại công việc. Có ${affected} công việc phụ thuộc bị chặn.` : 'Đã mở lại công việc.');
  };
  const refreshSectionTask = async () => {
    try { sync(await readTask(projectId, task.id)); setRefreshError(''); }
    catch (failure) { setRefreshError(kanbanErrorMessage(failure)); void project.refreshBoard(); }
  };

  const resultChanged = async () => {
    if (project.refreshTaskLifecycle(projectId) === false) return;
    try {
      updateDetail(await readTask(projectId, task.id));
      setRefreshError('');
    } catch (failure) {
      setRefreshError(kanbanErrorMessage(failure));
    }
  };

  const latestDetail = useRef(updateDetail);
  latestDetail.current = updateDetail;
  const removedLabelId = project.lastRemovedLabel?.id;
  const needsLabelRefresh = Boolean(removedLabelId && task.labelIds?.includes(removedLabelId));
  useEffect(() => {
    if (!needsLabelRefresh || busy || mode !== 'view') return;
    const controller = new AbortController();
    readTask(projectId, task.id, controller.signal).then((latest) => {
      if (!controller.signal.aborted) { latestDetail.current(latest); setRefreshError(''); }
    }).catch((failure) => {
      if (!controller.signal.aborted) setRefreshError(kanbanErrorMessage(failure));
    });
    return () => controller.abort();
  }, [busy, mode, needsLabelRefresh, projectId, removedLabelId, task.id]);

  if (mode === 'edit') return <TaskForm projectId={projectId} initialTask={task} project={project}
    onSaved={saved} onCommitted={sync} onCancel={(latest) => { setTask(latest ?? task); setMode('view'); }} onBusyChange={onBusyChange} />;

  const propertiesPanel = <div className="space-y-5">
    <div className="space-y-3">
      <h3 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">Thuộc tính</h3>
      <dl className={`grid gap-3.5 text-xs ${splitLayout ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        <div className="flex flex-col gap-1">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Trạng thái</dt>
          <dd className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
            <PlaneStatusIcon columnId={task.columnId} stateGroup={statusGroup} className="size-4" />
            <span>{STATUS_GROUPS[statusGroup]?.label ?? task.status}</span>
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Ưu tiên</dt>
          <dd className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
            <PlanePriorityIcon priority={normalizedPriority} className="size-4" />
            <span>{priorities[normalizedPriority]}</span>
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Ngày bắt đầu</dt>
          <dd className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
            <CalendarIcon className="size-3.5 text-slate-400" aria-hidden="true" />
            <DateValue value={task.startDate} />
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Hạn hoàn thành</dt>
          <dd className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
            <CalendarIcon className="size-3.5 text-slate-400" aria-hidden="true" />
            <DateValue value={task.dueDate} />
          </dd>
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Người phụ trách</dt>
          <dd className="space-y-1.5">
            {ids.length > 0 ? <div className="flex flex-wrap gap-1.5">
              {ids.map((id) => {
                const member = memberMap.get(id);
                const memberLabel = member?.name || id;
                return <span key={id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-0.5 pr-2.5 pl-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <span aria-hidden="true"><PlaneAvatar name={memberLabel} avatar={member?.avatar} size="w-5 h-5" textSize="text-[9px]" /></span>
                  <span>{memberLabel}</span>
                </span>;
              })}
            </div> : <span className="text-slate-400 dark:text-slate-500">Chưa giao</span>}
            {assignedAt && <p className="text-[11px] text-slate-400 dark:text-slate-500">Giao lúc <time dateTime={task.assignedAt}>{assignedAt}</time></p>}
          </dd>
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Nhãn</dt>
          <dd className="flex flex-wrap gap-1.5">
            {(task.labelIds ?? []).map((id) => {
              const label = project.labels.find((entry) => entry.id === id);
              return <span key={id} className="inline-flex items-center gap-1.5 break-all rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: label?.color ?? '#64748b' }} aria-hidden="true" />
                {label?.name || (project.labelsStatus === 'loading' ? 'Đang tải nhãn…' : 'Nhãn chưa xác định')}
              </span>;
            })}
            {!task.labelIds?.length && <span className="text-slate-400 dark:text-slate-500">Chưa có nhãn</span>}
          </dd>
        </div>
      </dl>
      {mode === 'assign' ? <TaskAssignment projectId={projectId} task={task} project={project} onBusyChange={onBusyChange}
        onSaved={saved} onCancel={(latest) => { setTask(latest); setMode('view'); }} /> : (
        mode === 'view' && (permissions.assign || permissions.claim) && <button type="button" className={`${buttonClass} w-full`} disabled={busy || lifecycleBusy} onClick={() => setMode('assign')}>
          <UserPlusIcon className="size-3.5 text-slate-500" aria-hidden="true" />
          {permissions.claim ? 'Tự nhận công việc' : ids.length ? 'Chuyển người phụ trách' : 'Giao việc'}
        </button>
      )}
    </div>

    <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800" aria-label="Phụ thuộc">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">Phụ thuộc</h3>
        {task.blockedByTaskIds?.length > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">Đang bị chặn</span>}
      </div>
      <TaskDependencies projectId={projectId} taskId={task.id} version={task.version} ids={task.dependsOnTaskIds ?? []} />
    </section>

    {mode === 'view' && <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
      {!extension && <button type="button" className={`${buttonClass} w-full`} onClick={() => showExtension(true)}>
        <ClockIcon className="size-3.5 text-slate-500" aria-hidden="true" />
        Xem gia hạn
      </button>}
      {extension && <fieldset disabled={busy}><ExtensionSection projectId={projectId} taskId={task.id} userId={project.currentUser.id}
        canRequest={!project.isReadOnly && Boolean(project.canWriteTasks) && ['OWNER', 'MEMBER'].includes(project.role) && ids.includes(project.currentUser.id) && !isCompletedTask(task)}
        canDecide={!project.isReadOnly && project.role === 'OWNER'} canCancel={!project.isReadOnly && project.role !== 'VIEWER'}
        memberName={name} isOpen={extension} onToggle={() => showExtension(false)} adding={addingExtension} setAdding={setAddingExtension}
        onChanged={refreshSectionTask} /></fieldset>}
    </section>}
    {mode === 'view' && <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
      {!blocker && <button type="button" className={`${buttonClass} w-full`} onClick={() => showBlocker(true)}>Xem vướng mắc</button>}
      {blocker && <fieldset disabled={busy}><BlockerSection projectId={projectId} taskId={task.id}
        memberName={name} isOpen={blocker} onToggle={() => showBlocker(false)} adding={addingBlocker} setAdding={setAddingBlocker}
        onChanged={refreshSectionTask} /></fieldset>}
      {refreshError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{refreshError}</p>}
    </section>}
  </div>;

  return <div className={splitLayout ? 'flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden' : 'flex-1 overflow-y-auto'}>
    <div className={splitLayout ? 'min-w-0 flex-1 space-y-5 px-5 py-5 sm:px-6 lg:overflow-y-auto' : 'space-y-5 px-5 py-5 sm:px-6'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="min-w-0 flex-1 break-words text-lg font-semibold leading-snug text-slate-900 dark:text-slate-50">{task.title || 'Công việc'}</h2>
        {mode === 'view' && <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {(permissions.edit || permissions.dependencies) && <button type="button" className={primaryClass} disabled={busy || lifecycleBusy} onClick={() => setMode('edit')}>
            <PencilSquareIcon className="size-3.5" aria-hidden="true" />
            {permissions.edit ? 'Chỉnh sửa' : 'Chỉnh sửa phụ thuộc'}
          </button>}
          {project.canReopenTasks && isCompletedTask(task) && <button type="button" className={buttonClass} disabled={busy || lifecycleBusy}
            onClick={() => setMode('reopen')}>
            <ArrowUturnLeftIcon className="size-3.5" aria-hidden="true" />
            Mở lại công việc
          </button>}
          {project.canDeleteTasks && <button type="button" className={`${buttonClass} border-rose-200 text-rose-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10`} disabled={busy || lifecycleBusy}
            onClick={() => project.requestTaskDeletion([task], { hasDetails: true })}>
            <TrashIcon className="size-3.5" aria-hidden="true" />
            Xóa công việc
          </button>}
        </div>}
      </div>

      {mode === 'reopen' && <TaskReopenForm projectId={projectId} task={task} issues={project.issues}
        disabled={!project.canReopenTasks || lifecycleBusy} onBusyChange={onBusyChange}
        onClose={() => setMode('view')} onSaved={reopened} onLatest={updateDetail}
        onAccessChanged={project.reloadTaskAccess} onRefresh={project.refreshBoard} />}

      <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/40">
        <p className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${task.description ? 'text-slate-700 dark:text-slate-200' : 'italic text-slate-400 dark:text-slate-500'}`}>
          {task.description || 'Chưa có mô tả.'}
        </p>
      </div>

      {!splitLayout && <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
        {propertiesPanel}
      </div>}

      {mode === 'view' && <TaskChecklist projectId={projectId} task={task} canEdit={permissions.checklist}
        busy={busy} disabled={lifecycleBusy || needsLabelRefresh} onBusyChange={onBusyChange} onLatest={sync}
        onSnapshot={syncChecklist} onAccessChanged={project.reloadTaskAccess} onMissing={project.refreshBoard} />}

      {mode === 'view' && <TaskNotes task={task} projectId={projectId} project={project} busy={busy} tab={notesTab} onTabChange={setNotesTab}
        onResultChanged={resultChanged} onTaskMissing={onTaskMissing} />}
    </div>

    {splitLayout && <aside className="w-full shrink-0 border-t border-slate-200 bg-slate-50/60 px-5 py-5 dark:border-slate-800 dark:bg-slate-900/40 lg:w-80 lg:overflow-y-auto lg:border-t-0 lg:border-l">
      {propertiesPanel}
    </aside>}
  </div>;
}

export function TaskDialog({ project, selection, creating, mode, onClose, onCreated }) {
  const projectId = project.activeProjectId;
  const taskId = selection?.id;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [created, setCreated] = useState(null);
  const busyRef = useRef(false);
  const onBusyChange = (value) => { busyRef.current = value; setBusy(value); };
  const refreshTask = useCallback(() => setAttempt((value) => value + 1), []);
  const confirmTaskMissing = useCallback(async (signal) => {
    try {
      await readTask(projectId, taskId, signal);
    } catch (error) {
      if (!signal.aborted && [403, 404].includes(errorStatus(error))) setResult({ attempt, error });
    }
  }, [attempt, projectId, taskId]);

  useEffect(() => {
    if (creating || !projectId || !taskId) return;
    const controller = new AbortController();
    readTask(projectId, taskId, controller.signal).then((task) => {
      if (!controller.signal.aborted) setResult({ attempt, task });
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ attempt, error });
    });
    return () => controller.abort();
  }, [attempt, creating, projectId, taskId]);

  const current = result?.attempt === attempt ? result : null;
  const close = () => { if (!busyRef.current) onClose(); };
  const copy = async () => {
    const link = `/projects/${encodeURIComponent(projectId)}/kanban?${new URLSearchParams({ task: taskId })}`;
    try { await navigator.clipboard.writeText(new URL(link, window.location.origin).href); setCopied(true); }
    catch { setCopied(false); }
  };

  const taskStatusGroup = current?.task ? (isCompletedTask(current.task) ? 'DONE' : current.task.status) : null;

  return <Dialog open onClose={close} className="relative z-50">
    <DialogBackdrop className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]" />
    <div className={`fixed inset-0 ${layoutClasses[mode] || layoutClasses.modal}`}>
      <DialogPanel className={`${panelClasses(creating, mode)} flex flex-col overflow-hidden bg-white text-slate-900 shadow-2xl dark:bg-[#0f172a] dark:text-slate-100`}>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {creating ? (
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400" aria-hidden="true">
                <PlusCircleIcon className="size-4" />
              </span>
            ) : current?.task ? (
              <PlaneStatusIcon columnId={current.task.columnId} stateGroup={taskStatusGroup} className="size-4 shrink-0" />
            ) : null}
            <DialogTitle className={`truncate text-sm font-semibold ${!creating && current?.task?.code ? 'rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200' : 'text-slate-900 dark:text-slate-100'}`}>
              {creating ? 'Tạo công việc' : current?.task?.code || 'Chi tiết công việc'}
            </DialogTitle>
            {creating && project.projectMeta?.name && (
              <span className="hidden truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 sm:inline-block dark:bg-slate-800 dark:text-slate-400">
                {project.projectMeta.name}
              </span>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {!creating && current?.task && <button type="button" onClick={copy} className={`${buttonClass} h-8 px-2.5`}>
              {copied ? <CheckIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" /> : <LinkIcon className="size-3.5 text-slate-400" aria-hidden="true" />}
              <span>{copied ? 'Đã sao chép liên kết' : 'Sao chép liên kết'}</span>
            </button>}
            {!creating && <PlaneDropdown
              ariaLabel="Cách xem chi tiết"
              value={mode}
              onChange={(value) => project.setPeekMode(value)}
              variant="select"
              showSearch={false}
              align="right"
              dropdownWidth="w-44"
              triggerClassName="h-8 py-1 rounded-lg min-w-32"
              options={Object.entries(modes).map(([value, label]) => ({ value, label }))}
            />}
            <button type="button" disabled={busy} onClick={close} aria-label="Đóng"
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200">
              <XMarkIcon className="size-5" aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {creating ? <TaskForm projectId={projectId} initialTask={null} project={project} onBusyChange={onBusyChange}
            onSaved={onCreated} onCancel={() => created ? onCreated(created) : close()}
            onCommitted={(task) => { setCreated(task); void project.refreshBoard(); }} /> : <>
            {!current && <div className="flex flex-1 items-center justify-center p-10">
              <p role="status" className="text-sm text-slate-500 dark:text-slate-400">Đang tải chi tiết công việc…</p>
            </div>}
            {current?.error && <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
              <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">{errorStatus(current.error) === 404 ? 'Không tìm thấy công việc trong dự án.' : kanbanErrorMessage(current.error, 'Bạn không có quyền xem công việc này.')}</p>
              {![403, 404].includes(errorStatus(current.error)) && <button type="button" className={buttonClass} onClick={refreshTask}>Thử lại</button>}
            </div>}
            {current?.task && <TaskDetail initialTask={current.task} selection={selection} projectId={projectId} project={project} viewMode={mode} busy={busy}
              onBusyChange={onBusyChange} onTaskMissing={confirmTaskMissing} />}
          </>}
        </div>
      </DialogPanel>
    </div>
  </Dialog>;
}
