import { useEffect, useRef, useState } from 'react';
import { assignProjectTaskApi } from 'api/board.api';
import { getProjectMembersApi } from 'api/workspace.api';
import { errorCode, errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { unwrapData } from 'src/features/shared/types/api';
import { assigneeIds, eligibleAssignees, taskPermissions } from './taskFields';
import { readTask } from './taskRequests';
import { buttonClass, inputClass, primaryClass } from './TaskDependencies';

export function TaskAssignment({ projectId, task, project, onSaved, onCancel, onBusyChange }) {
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
        onSaved(saved);
      } catch (failure) {
        const status = errorStatus(failure);
        const code = errorCode(failure);
        setError(kanbanErrorMessage(failure, 'Bạn hoặc người nhận hiện không đủ quyền để phân công công việc này.'));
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

  return <form onSubmit={submit} className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700" aria-label="Phân công công việc">
    <h3 className="font-semibold">{project.role === 'MEMBER' ? 'Tự nhận công việc' : old.length ? 'Chuyển người phụ trách' : 'Giao việc'}</h3>
    <p className="text-sm">Đang phụ trách: {old.map(name).join(', ') || 'Chưa giao'}</p>
    {assign && members?.attempt !== attempt && <p role="status" className="text-sm">Đang tải thành viên dự án…</p>}
    {assign && members?.attempt === attempt && members.error && <p role="alert" className="text-sm text-red-600">Không tải được thành viên dự án. <button type="button" className="underline" onClick={() => setAttempt(attempt + 1)}>Thử lại</button></p>}
    {assign && <label className="block space-y-1 text-sm">Người nhận
      <select className={inputClass} value={person} disabled={pending || reload || !options.length} onChange={(event) => setPerson(event.target.value)}>
        <option value="">Chọn thành viên</option>
        {options.map((member) => <option key={member.id} value={member.id}>{member.name}{member.email && member.email !== member.name ? ` · ${member.email}` : ''}</option>)}
      </select>
    </label>}
    {claim && <p className="text-sm">Người nhận: {project.currentUser.name || name(person)}</p>}
    <label className="block space-y-1 text-sm">Lý do (không bắt buộc)
      <textarea className={inputClass} value={reason} maxLength={1000} rows={2} disabled={pending || (!assign && !claim)} onChange={(event) => setReason(event.target.value)} />
    </label>
    {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    {reload && !latest && <button type="button" disabled={pending} className={buttonClass} onClick={() => run(load)}>Tải lại công việc</button>}
    {latest && <div className="space-y-2 rounded-lg border border-amber-300 p-3 text-sm">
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
