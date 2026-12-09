import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { assignProjectTaskApi } from 'api/board.api';
import { getProjectMembersApi } from 'api/workspace.api';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { errorCode, errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { unwrapData } from 'src/features/shared/types/api';
import { assigneeIds, eligibleAssignees, taskPermissions } from './taskFields';
import { readTask } from './taskRequests';
import { buttonClass, inputClass, primaryClass } from './TaskDependencies';

export function TaskAssignment({ projectId, task, project, onSaved, onCancel, onBusyChange }) {
  const personSelectId = useId();
  const [base, setBase] = useState(task);
  const [person, setPerson] = useState(project.role === 'MEMBER' ? project.currentUser.id : '');
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(false);
  const [latest, setLatest] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [members, setMembers] = useState(null);
  const active = useRef(false);
  const { assign, claim } = taskPermissions(base, project);
  const old = assigneeIds(base);

  useEffect(() => {
    if (!assign) return;
    const controller = new AbortController();
    getProjectMembersApi(projectId, { signal: controller.signal, skipToast: true }).then(({ data }) => {
      if (controller.signal.aborted) return;
      const payload = unwrapData(data);
      const list = Array.isArray(payload) ? payload : payload?.members ?? [];
      setMembers({ attempt, items: eligibleAssignees(list).map((member) => ({
        id: member.userId, name: member.displayName || member.email || member.userId, email: member.email,
      })).filter(({ id }) => id) });
    }).catch((failure) => {
      if (!controller.signal.aborted) setMembers({ attempt, error: failure });
    });
    return () => controller.abort();
  }, [assign, attempt, projectId]);

  const options = members?.attempt === attempt ? members.items ?? [] : [];
  const name = (id) => options.find((member) => member.id === id)?.name || project.members.find((member) => member.id === id)?.name || id;
  const load = async () => {
    try { setLatest(await readTask(projectId, task.id)); }
    catch (failure) { setError(kanbanErrorMessage(failure)); }
  };
  const run = async (action) => {
    if (active.current) return;
    active.current = true;
    setPending(true);
    onBusyChange(true);
    try { await action(); } finally { active.current = false; setPending(false); onBusyChange(false); }
  };
  const valid = claim ? person === project.currentUser.id : assign && options.some(({ id }) => id === person)
    && !(old.length === 1 && old[0] === person && base.assigneeId === person);

  const submit = (event) => {
    event.preventDefault();
    if (reload || !valid) return;
    return run(async () => {
      setError('');
      try {
        const saved = unwrapData((await assignProjectTaskApi(projectId, task.id, {
          version: base.version, assigneeId: person, ...(reason.trim() && { reason: reason.trim() }),
        })).data);
        toast.success('Đã cập nhật người phụ trách');
        onSaved(saved);
      } catch (failure) {
        const status = errorStatus(failure);
        const code = errorCode(failure);
        const msg = kanbanErrorMessage(failure, 'Bạn hoặc người nhận hiện không đủ quyền để phân công công việc này.');
        setError(msg);
        toast.error(msg);
        if (status === 403 || status === 404) {
          setAttempt((value) => value + 1);
          project.reloadTaskAccess();
        }
        if (status === 409 || status === 403 || status === 404 || !status || status >= 500 || code === 'PROJECT_NOT_ACTIVE') {
          setReload(true);
          await load();
        }
      }
    });
  };

  return <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-700 dark:bg-slate-900" aria-label="Phân công công việc">
    <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">{project.role === 'MEMBER' ? 'Tự nhận công việc' : old.length ? 'Chuyển người phụ trách' : 'Giao việc'}</h3>
    <p className="text-xs text-slate-500 dark:text-slate-400">Đang phụ trách: <span className="font-medium text-slate-700 dark:text-slate-200">{old.map(name).join(', ') || 'Chưa giao'}</span></p>
    {assign && members?.attempt !== attempt && <p role="status" className="text-xs text-slate-500">Đang tải thành viên dự án…</p>}
    {assign && members?.attempt === attempt && members.error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">Không tải được thành viên dự án. <button type="button" className="underline" onClick={() => setAttempt(attempt + 1)}>Thử lại</button></p>}
    {assign && <div className="block space-y-1 text-xs">
      <label htmlFor={personSelectId} className="block font-medium text-slate-600 dark:text-slate-300">Người nhận</label>
      <PlaneDropdown
        id={personSelectId}
        value={person}
        onChange={setPerson}
        variant="select"
        showSearch={options.length > 5}
        searchPlaceholder="Tìm thành viên..."
        disabled={pending || reload || !options.length}
        placeholder="Chọn thành viên"
        dropdownWidth="w-full"
        triggerClassName="h-9 py-1.5 rounded-lg"
        options={[
          { value: '', label: 'Chọn thành viên' },
          ...options.map((member) => ({
            value: member.id,
            label: member.name,
            sublabel: member.email && member.email !== member.name ? member.email : undefined,
          })),
        ]}
      />
    </div>}
    {claim && <p className="text-xs font-medium text-slate-700 dark:text-slate-200">Người nhận: {project.currentUser.name || name(person)}</p>}
    <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Lý do (không bắt buộc)
      <textarea className={inputClass} value={reason} maxLength={1000} rows={2} placeholder="Nhập lý do phân công..." disabled={pending || (!assign && !claim)} onChange={(event) => setReason(event.target.value)} />
    </label>
    {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    {reload && !latest && <button type="button" disabled={pending} className={buttonClass} onClick={() => run(load)}>Tải lại công việc</button>}
    {latest && <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/70 p-2.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
      <p>Phiên bản {latest.version} đang giao cho {assigneeIds(latest).map(name).join(', ') || 'chưa có người phụ trách'}. Hãy kiểm tra lại trước khi gửi.</p>
      <button type="button" className={buttonClass} disabled={pending} onClick={() => {
        setBase(latest); setLatest(null); setReload(false); setError('');
      }}>Dùng phiên bản mới để tiếp tục</button>
    </div>}
    <div className="flex justify-end gap-2">
      <button type="button" className={buttonClass} disabled={pending} onClick={() => onCancel(latest ?? base)}>Hủy</button>
      <button type="submit" className={primaryClass} disabled={pending || reload || !valid}>{pending ? 'Đang lưu…' : 'Xác nhận phân công'}</button>
    </div>
  </form>;
}
