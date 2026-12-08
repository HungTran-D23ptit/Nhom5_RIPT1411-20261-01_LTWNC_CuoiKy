import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { toast } from 'sonner';
import { taskCalendarDay, STATUS_GROUPS } from 'src/features/kanban/constants';
import { errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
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
import { buttonClass, inputClass, primaryClass, TaskDependencies } from './TaskDependencies';

const modes = { 'side-peek': 'Xem nhanh', modal: 'Hộp thoại', 'full-screen': 'Toàn màn hình' };
const layoutClasses = {
  'side-peek': 'flex justify-end', modal: 'flex items-center justify-center p-2 sm:p-6', 'full-screen': 'flex',
};
const panelClasses = {
  'side-peek': 'w-full max-w-3xl', modal: 'max-h-full w-full max-w-3xl rounded-xl', 'full-screen': 'w-full',
};

function DateValue({ value }) {
  const date = value && taskCalendarDay(value);
  return date ? <time dateTime={date}>{date.split('-').reverse().join('/')}</time> : 'Chưa đặt';
}

function TaskNotes({ task, projectId, project, busy, tab, onTabChange, onResultChanged, onTaskMissing }) {
  const [commentDraft, setCommentDraft] = useState('');
  return <section className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Nội dung bổ sung">
      {[['comments', 'Bình luận'], ['history', 'Lịch sử'], ['results', 'Kết quả']].map(([id, label]) =>
        <button key={id} type="button" aria-pressed={tab === id} onClick={() => onTabChange(id)}
          className={tab === id ? primaryClass : buttonClass}>{label}</button>)}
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

function TaskDetail({ initialTask, selection, projectId, project, busy, onBusyChange, onTaskMissing }) {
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
  const names = new Map(project.members.map(({ id, name }) => [id, name]));
  const name = (id) => names.get(id) || id;
  const ids = assigneeIds(task);
  const assignedAt = taskDateTime(task.assignedAt);
  const initialSelection = project.activeModalIssue?.id === task.id ? project.activeModalIssue : selection;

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

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h2 className="min-w-0 break-words text-xl font-semibold">{task.title || 'Công việc'}</h2>
      {mode === 'view' && <div className="flex flex-wrap gap-2">
        {(permissions.edit || permissions.dependencies) && <button type="button" className={primaryClass} disabled={busy || lifecycleBusy} onClick={() => setMode('edit')}>{permissions.edit ? 'Chỉnh sửa' : 'Chỉnh sửa phụ thuộc'}</button>}
        {project.canReopenTasks && isCompletedTask(task) && <button type="button" className={buttonClass} disabled={busy || lifecycleBusy}
          onClick={() => setMode('reopen')}>Mở lại công việc</button>}
        {project.canDeleteTasks && <button type="button" className={`${buttonClass} text-rose-700 dark:text-rose-300`} disabled={busy || lifecycleBusy}
          onClick={() => project.requestTaskDeletion([task], { hasDetails: true })}>Xóa công việc</button>}
      </div>}
    </div>
    {mode === 'reopen' && <TaskReopenForm projectId={projectId} task={task} issues={project.issues}
      disabled={!project.canReopenTasks || lifecycleBusy} onBusyChange={onBusyChange}
      onClose={() => setMode('view')} onSaved={reopened} onLatest={updateDetail}
      onAccessChanged={project.reloadTaskAccess} onRefresh={project.refreshBoard} />}
    <p className="whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-200">{task.description || 'Chưa có mô tả.'}</p>
    <dl className="grid gap-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700 sm:grid-cols-2">
      <div><dt className="text-slate-500 dark:text-slate-400">Trạng thái</dt><dd>{STATUS_GROUPS[isCompletedTask(task) ? 'DONE' : task.status]?.label ?? task.status}</dd></div>
      <div><dt className="text-slate-500 dark:text-slate-400">Ưu tiên</dt><dd>{priorities[normalizePriority(task.priority)]}</dd></div>
      <div><dt className="text-slate-500 dark:text-slate-400">Ngày bắt đầu</dt><dd><DateValue value={task.startDate} /></dd></div>
      <div><dt className="text-slate-500 dark:text-slate-400">Hạn hoàn thành</dt><dd><DateValue value={task.dueDate} /></dd></div>
      <div>
        <dt className="text-slate-500 dark:text-slate-400">Người phụ trách</dt>
        <dd>{ids.map(name).join(', ') || 'Chưa giao'}</dd>
        {assignedAt && <dd className="text-xs text-slate-500 dark:text-slate-400">Giao lúc <time dateTime={task.assignedAt}>{assignedAt}</time></dd>}
      </div>
      <div><dt className="text-slate-500 dark:text-slate-400">Nhãn</dt><dd className="flex flex-wrap gap-2">{(task.labelIds ?? []).map((id) => {
        const label = project.labels.find((entry) => entry.id === id);
        return <span key={id} className="inline-flex items-center gap-1.5 break-all"><span className="size-2 rounded-full" style={{ backgroundColor: label?.color ?? '#64748b' }} />{label?.name || (project.labelsStatus === 'loading' ? 'Đang tải nhãn…' : 'Nhãn chưa xác định')}</span>;
      })}{!task.labelIds?.length && 'Chưa có nhãn'}</dd></div>
    </dl>
    {mode === 'assign' ? <TaskAssignment projectId={projectId} task={task} project={project} onBusyChange={onBusyChange}
      onSaved={saved} onCancel={(latest) => { setTask(latest); setMode('view'); }} /> : (
      mode === 'view' && (permissions.assign || permissions.claim) && <button type="button" className={buttonClass} disabled={busy || lifecycleBusy} onClick={() => setMode('assign')}>
        {permissions.claim ? 'Tự nhận công việc' : ids.length ? 'Chuyển người phụ trách' : 'Giao việc'}
      </button>
    )}
    <section className="space-y-2" aria-label="Phụ thuộc">
      <h3 className="font-semibold">Phụ thuộc {task.blockedByTaskIds?.length > 0 && <span className="text-sm text-amber-700 dark:text-amber-300">· Đang bị chặn</span>}</h3>
      <TaskDependencies projectId={projectId} taskId={task.id} version={task.version} ids={task.dependsOnTaskIds ?? []} />
    </section>
    {mode === 'view' && <TaskChecklist projectId={projectId} task={task} canEdit={permissions.checklist}
      busy={busy} disabled={lifecycleBusy || needsLabelRefresh} onBusyChange={onBusyChange} onLatest={sync}
      onSnapshot={syncChecklist} onAccessChanged={project.reloadTaskAccess} onMissing={project.refreshBoard} />}
    {mode === 'view' && <section className="space-y-2">
      {!extension && <button type="button" className={buttonClass} onClick={() => showExtension(true)}>Xem gia hạn</button>}
      {extension && <fieldset disabled={busy}><ExtensionSection projectId={projectId} taskId={task.id} userId={project.currentUser.id}
        canRequest={!project.isReadOnly && Boolean(project.canWriteTasks) && ['OWNER', 'MEMBER'].includes(project.role) && ids.includes(project.currentUser.id) && !isCompletedTask(task)}
        canDecide={!project.isReadOnly && project.role === 'OWNER'} canCancel={!project.isReadOnly && project.role !== 'VIEWER'}
        memberName={name} isOpen={extension} onToggle={() => showExtension(false)} adding={addingExtension} setAdding={setAddingExtension}
        onChanged={refreshSectionTask} /></fieldset>}
    </section>}
    {mode === 'view' && <section className="space-y-2">
      {!blocker && <button type="button" className={buttonClass} onClick={() => showBlocker(true)}>Xem vướng mắc</button>}
      {blocker && <fieldset disabled={busy}><BlockerSection projectId={projectId} taskId={task.id}
        memberName={name} isOpen={blocker} onToggle={() => showBlocker(false)} adding={addingBlocker} setAdding={setAddingBlocker}
        onChanged={refreshSectionTask} /></fieldset>}
      {refreshError && <p role="alert" className="text-sm text-red-600">{refreshError}</p>}
    </section>}
    {mode === 'view' && <TaskNotes task={task} projectId={projectId} project={project} busy={busy} tab={notesTab} onTabChange={setNotesTab}
      onResultChanged={resultChanged} onTaskMissing={onTaskMissing} />}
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

  return <Dialog open onClose={close} className="relative z-50">
    <DialogBackdrop className="fixed inset-0 bg-slate-950/55" />
    <div className={`fixed inset-0 ${layoutClasses[mode] || layoutClasses.modal}`}>
      <DialogPanel className={`${panelClasses[mode] || panelClasses.modal} flex flex-col overflow-hidden bg-white text-slate-900 shadow-2xl dark:bg-[#0c111d] dark:text-slate-100`}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <DialogTitle className="text-sm font-semibold">{creating ? 'Tạo công việc' : current?.task?.code || 'Chi tiết công việc'}</DialogTitle>
          <div className="flex flex-wrap items-center gap-2">
            {!creating && current?.task && <button type="button" onClick={copy} className={buttonClass}>{copied ? 'Đã sao chép liên kết' : 'Sao chép liên kết'}</button>}
            {!creating && <select aria-label="Cách xem chi tiết" className={`${inputClass} w-auto`} value={mode} onChange={(event) => project.setPeekMode(event.target.value)}>
              {Object.entries(modes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>}
            <button type="button" disabled={busy} onClick={close} className={buttonClass}>Đóng</button>
          </div>
        </header>
        <div className="w-full max-w-4xl self-center overflow-y-auto p-4 sm:p-6">
          {creating ? <TaskForm projectId={projectId} initialTask={null} project={project} onBusyChange={onBusyChange}
            onSaved={onCreated} onCancel={() => created ? onCreated(created) : close()}
            onCommitted={(task) => { setCreated(task); void project.refreshBoard(); }} /> : <>
            {!current && <p role="status">Đang tải chi tiết công việc…</p>}
            {current?.error && <div className="space-y-2">
              <p role="alert">{errorStatus(current.error) === 404 ? 'Không tìm thấy công việc trong dự án.' : kanbanErrorMessage(current.error, 'Bạn không có quyền xem công việc này.')}</p>
              {![403, 404].includes(errorStatus(current.error)) && <button type="button" className={buttonClass} onClick={refreshTask}>Thử lại</button>}
            </div>}
            {current?.task && <TaskDetail initialTask={current.task} selection={selection} projectId={projectId} project={project} busy={busy}
              onBusyChange={onBusyChange} onTaskMissing={confirmTaskMissing} />}
          </>}
        </div>
      </DialogPanel>
    </div>
  </Dialog>;
}
