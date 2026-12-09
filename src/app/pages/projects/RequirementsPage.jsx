import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { acceptRequirement, createRequirement, deleteRequirement, listRequirements, updateRequirement, workErrorMessage } from 'api/work';
import { listEvidence, listTaskOptions } from 'src/features/evidence/api';
import { STATUS_LABELS } from 'src/features/evidence/utils';
import { unwrapData } from 'src/features/shared/types/api';
import { PlanePriorityIcon } from './components/PlanePriorityIcon';
import { PlaneDropdown } from './components/PlaneDropdown';
import { buttonClass, formatDate } from './components/work-task/format';
import { Badge, InlineError, Modal, PropertyChip } from './components/work-task/ui';
import { PaperclipIcon, PencilIcon, TrashIcon } from './components/work-task/icons';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';

const PRIORITIES = [
  { value: 'URGENT', label: 'Khẩn cấp' },
  { value: 'HIGH', label: 'Cao' },
  { value: 'MEDIUM', label: 'Trung bình' },
  { value: 'LOW', label: 'Thấp' },
  { value: 'NONE', label: 'Không' },
];
const priorityLabel = (value) => PRIORITIES.find((p) => p.value === value)?.label || 'Không';
const EMPTY_FORM = { id: null, title: '', description: '', priority: 'NONE' };

function RequirementIcon({ className = 'size-4' }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path d="M4 2.75h8A1.25 1.25 0 0 1 13.25 4v8A1.25 1.25 0 0 1 12 13.25H4A1.25 1.25 0 0 1 2.75 12V4A1.25 1.25 0 0 1 4 2.75Z" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="m5.5 8 1.75 1.75L10.75 6.25" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Task và minh chứng đã gắn vào một yêu cầu (qua liên kết yêu cầu – task – minh chứng). */
function RequirementLinks({ projectId, requirementId }) {
  const [state, setState] = useState({ status: 'loading', items: [], tasks: new Map(), error: '' });

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listEvidence(projectId, { requirementId, page: 1, limit: 100 }, controller.signal),
      listTaskOptions(projectId, controller.signal).catch(() => []),
    ])
      .then(([evidence, tasks]) => {
        if (controller.signal.aborted) return;
        setState({
          status: 'ready',
          items: (evidence?.items || []).filter((e) => e.status !== 'WITHDRAWN' && e.status !== 'REPLACED'),
          tasks: new Map(tasks.map((t) => [String(t.id), t])),
          error: '',
        });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setState({ status: 'error', items: [], tasks: new Map(), error: workErrorMessage(err, 'Không tải được minh chứng của yêu cầu') });
      });
    return () => controller.abort();
  }, [projectId, requirementId]);

  if (state.status === 'loading') return <p className="text-xs text-[#94a3b8]">Đang tải task và minh chứng…</p>;
  if (state.status === 'error') return <InlineError message={state.error} />;
  if (!state.items.length) return <p className="text-xs text-[#94a3b8]">Chưa có minh chứng nào gắn với yêu cầu này. Thành viên chọn yêu cầu khi nộp minh chứng.</p>;

  return (
    <table className="w-full text-left text-xs">
      <thead>
        <tr className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
          <th className="py-1 pr-3 font-medium">Task</th>
          <th className="py-1 pr-3 font-medium">Minh chứng</th>
          <th className="py-1 font-medium">Trạng thái</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
        {state.items.map((e) => {
          const task = e.taskId ? state.tasks.get(String(e.taskId)) : null;
          return (
            <tr key={e.id} className="text-[#0f172a] dark:text-[#f8fafc]">
              <td className="py-1.5 pr-3">
                {task ? `${task.code ? `${task.code} · ` : ''}${task.title || 'Task chưa đặt tên'}` : e.taskId ? 'Task không còn tồn tại' : '—'}
              </td>
              <td className="py-1.5 pr-3">
                <Link className="text-[#3f76ff] hover:underline" to={`/projects/${encodeURIComponent(projectId)}/evidence?evidence=${encodeURIComponent(e.id)}`}>
                  {e.title}
                </Link>
              </td>
              <td className="py-1.5">
                {e.status === 'APPROVED' ? <Badge tone="success">{STATUS_LABELS[e.status]}</Badge> : <Badge>{STATUS_LABELS[e.status] || e.status}</Badge>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function RequirementsPage({ projectId }) {
  const { hasProjectPermission, isProjectClosed } = useProject();
  const canManageRequirements =
    hasProjectPermission(PROJECT_PERMISSION.REQUIREMENT_MANAGE) && !isProjectClosed;
  // Nghiệm thu theo quyền động "Quản lý yêu cầu dự án" (requirement.manage) do Owner tick cho từng vai trò.
  const canAccept = canManageRequirements;
  const [query, setQuery] = useState({ q: '', priority: '', page: 1 });
  const [data, setData] = useState({ items: [], meta: { total: 0, page: 1, totalPages: 1 } });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [modalError, setModalError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [accepting, setAccepting] = useState(null);
  const [acceptComment, setAcceptComment] = useState('');
  const [acceptError, setAcceptError] = useState('');

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const params = { page: query.page, limit: 20, ...(query.q.trim() ? { q: query.q.trim() } : {}), ...(query.priority ? { priority: query.priority } : {}) };
      const res = await listRequirements(projectId, params);
      const payload = unwrapData(res.data) || {};
      setData({ items: payload.items || [], meta: payload.meta || { total: 0, page: 1, totalPages: 1 } });
      setError('');
    } catch (err) {
      setError(workErrorMessage(err, 'Không tải được danh sách yêu cầu'));
    } finally {
      setLoading(false);
    }
  }, [projectId, query]);

  useEffect(() => {
    load();
  }, [load]);

  const closeModal = useCallback(() => {
    setModal(null);
    setModalError('');
  }, []);

  const save = async (e) => {
    e.preventDefault();
    if (!modal?.title.trim()) return;
    setBusy(true);
    setModalError('');
    try {
      const payload = { title: modal.title.trim(), priority: modal.priority };
      if (modal.id) await updateRequirement(projectId, modal.id, { ...payload, description: modal.description.trim() });
      else await createRequirement(projectId, { ...payload, ...(modal.description.trim() ? { description: modal.description.trim() } : {}) });
      closeModal();
      await load();
    } catch (err) {
      setModalError(workErrorMessage(err, modal.id ? 'Không cập nhật được yêu cầu' : 'Không tạo được yêu cầu'));
    } finally {
      setBusy(false);
    }
  };

  const closeAccept = () => {
    setAccepting(null);
    setAcceptComment('');
    setAcceptError('');
  };

  const accept = async () => {
    setBusy(true);
    setAcceptError('');
    try {
      await acceptRequirement(projectId, accepting.id, acceptComment.trim());
      closeAccept();
      await load();
    } catch (err) {
      setAcceptError(workErrorMessage(err, 'Không nghiệm thu được yêu cầu'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await deleteRequirement(projectId, confirmDelete.id);
      setConfirmDelete(null);
      await load();
    } catch (err) {
      setError(workErrorMessage(err, 'Không xóa được yêu cầu'));
      setConfirmDelete(null);
    } finally {
      setBusy(false);
    }
  };

  if (!projectId) {
    return <div className="p-6 text-sm text-[#64748b]">Chưa chọn dự án. Hãy mở một dự án để xem yêu cầu.</div>;
  }

  const filtered = Boolean(query.q.trim() || query.priority);

  return (
    <div className="flex h-full min-h-full flex-col bg-white dark:bg-[#0c111d]">
      <header className="flex min-h-[52px] flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] px-4 py-2 dark:border-[#1e293b]">
        <div className="flex items-center gap-2">
          <span className="text-[#64748b] dark:text-[#94a3b8]">
            <RequirementIcon />
          </span>
          <h1 className="text-sm font-medium text-[#0f172a] dark:text-[#f8fafc]">Yêu cầu dự án</h1>
          <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-medium text-[#64748b] dark:bg-[#1e293b] dark:text-[#94a3b8]">{data.meta.total}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-7 items-center gap-1.5 rounded-md border border-[#e2e8f0] px-2 focus-within:border-[#3f76ff] dark:border-[#1e293b]">
            <svg viewBox="0 0 16 16" className="size-3.5 text-[#94a3b8]" aria-hidden="true">
              <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="m10.25 10.25 3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            <input
              className="w-40 bg-transparent text-xs text-[#0f172a] outline-none placeholder:text-[#94a3b8] dark:text-[#f8fafc]"
              placeholder="Tìm theo mã hoặc tên"
              value={query.q}
              onChange={(e) => setQuery((q) => ({ ...q, q: e.target.value, page: 1 }))}
              aria-label="Tìm yêu cầu"
            />
          </label>
          <PlaneDropdown
            value={query.priority}
            onChange={(val) => setQuery((q) => ({ ...q, priority: val, page: 1 }))}
            variant="select"
            showSearch={false}
            ariaLabel="Lọc mức ưu tiên"
            className="w-40"
            dropdownWidth="w-48"
            align="right"
            triggerClassName="h-7 py-0.5 rounded-md"
            options={[
              { value: '', label: 'Mọi mức ưu tiên' },
              ...PRIORITIES.map((p) => ({
                value: p.value,
                label: p.label,
                icon: <PlanePriorityIcon priority={p.value} className="size-3.5" />,
              })),
            ]}
          />
          {canManageRequirements && (
            <button type="button" className={buttonClass.primary} onClick={() => setModal({ ...EMPTY_FORM })}>
              + Thêm yêu cầu
            </button>
          )}
        </div>
      </header>

      {error && (
        <div className="px-4 pt-3">
          <InlineError message={error} />
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex h-11 items-center gap-3 px-4">
                <span className="h-3 w-14 animate-pulse rounded bg-[#f1f5f9] dark:bg-[#1e293b]" />
                <span className="h-3 w-1/3 animate-pulse rounded bg-[#f1f5f9] dark:bg-[#1e293b]" />
              </div>
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-20 text-center">
            <span className="mb-3 text-[#cbd5e1] dark:text-[#334155]">
              <RequirementIcon className="size-12" />
            </span>
            <p className="text-sm font-medium text-[#0f172a] dark:text-[#f8fafc]">{filtered ? 'Không có yêu cầu phù hợp' : 'Chưa có yêu cầu nào'}</p>
            <p className="mt-1 max-w-sm text-xs text-[#64748b] dark:text-[#94a3b8]">
              {filtered ? 'Thử đổi từ khóa hoặc bỏ bộ lọc.' : 'Ghi lại các yêu cầu dự án cần đáp ứng để liên kết với task và minh chứng.'}
            </p>
            {!filtered && canManageRequirements && (
              <button type="button" className={`${buttonClass.primary} mt-4`} onClick={() => setModal({ ...EMPTY_FORM })}>
                + Thêm yêu cầu đầu tiên
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
            {data.items.map((r) => (
              <li key={r.id}>
                <div className="group flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 transition-colors hover:bg-[#f8fafc] dark:hover:bg-[#131b2e]">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  aria-expanded={expandedId === r.id}
                  onClick={() => setExpandedId((id) => (id === r.id ? null : r.id))}
                  title="Xem task và minh chứng đã gắn"
                >
                  <span className="w-16 shrink-0 text-xs font-medium text-[#94a3b8]">{r.code}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-[#0f172a] dark:text-[#f8fafc]">{r.title}</span>
                    {r.description && <span className="block truncate text-xs text-[#94a3b8]">{r.description}</span>}
                  </span>
                </button>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <PropertyChip title="Mức ưu tiên">
                    <PlanePriorityIcon priority={r.priority} className="size-3.5" />
                    {priorityLabel(r.priority)}
                  </PropertyChip>
                  <PropertyChip title="Số minh chứng và task đã liên kết">
                    <PaperclipIcon className="size-3" />
                    {r.evidenceLinkCount} · {r.linkedTaskCount} task
                  </PropertyChip>
                  {r.accepted ? <Badge tone="success">Đã nghiệm thu</Badge> : <Badge>Chưa nghiệm thu</Badge>}
                  {canAccept && !r.accepted && (
                    <button type="button" className={buttonClass.neutral} onClick={() => setAccepting(r)}>
                      Nghiệm thu
                    </button>
                  )}
                  <span className="hidden w-20 text-right text-[11px] text-[#94a3b8] sm:inline">{formatDate(r.updatedAt)}</span>
                  {canManageRequirements && (
                    <>
                      <button
                        type="button"
                        className={`${buttonClass.icon} sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100`}
                        disabled={r.accepted}
                        title={r.accepted ? 'Đã nghiệm thu, không sửa được' : 'Sửa'}
                        aria-label={`Sửa ${r.code}`}
                        onClick={() => setModal({ id: r.id, title: r.title, description: r.description || '', priority: r.priority })}
                      >
                        <PencilIcon />
                      </button>
                      <button
                        type="button"
                        className={`${buttonClass.icon} hover:!text-[#ef4444] sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100`}
                        disabled={r.evidenceLinkCount > 0}
                        title={r.evidenceLinkCount > 0 ? 'Còn minh chứng liên kết, cần gỡ trước khi xóa' : 'Xóa'}
                        aria-label={`Xóa ${r.code}`}
                        onClick={() => setConfirmDelete(r)}
                      >
                        <TrashIcon />
                      </button>
                    </>
                  )}
                </div>
                </div>
                {expandedId === r.id && (
                  <div className="border-t border-[#f1f5f9] bg-[#fbfcfd] px-4 py-3 pl-[5.75rem] dark:border-[#1e293b] dark:bg-[#0f1625]">
                    <RequirementLinks projectId={projectId} requirementId={r.id} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {data.meta.totalPages > 1 && (
        <nav className="flex items-center justify-end gap-2 border-t border-[#e2e8f0] px-4 py-2 text-xs dark:border-[#1e293b]" aria-label="Phân trang yêu cầu">
          <span className="text-[#94a3b8]">
            Trang {data.meta.page}/{data.meta.totalPages}
          </span>
          <button type="button" className={buttonClass.neutral} disabled={query.page <= 1} onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))}>
            ‹ Trước
          </button>
          <button type="button" className={buttonClass.neutral} disabled={query.page >= data.meta.totalPages} onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))}>
            Sau ›
          </button>
        </nav>
      )}

      <Modal
        open={canManageRequirements && Boolean(modal)}
        onClose={closeModal}
        title={modal?.id ? 'Sửa yêu cầu' : 'Tạo yêu cầu'}
        footer={
          <>
            <button type="button" className={buttonClass.neutral} onClick={closeModal}>
              Hủy
            </button>
            <button type="submit" form="requirement-form" className={buttonClass.primary} disabled={busy || !modal?.title.trim()}>
              {modal?.id ? 'Lưu thay đổi' : 'Tạo yêu cầu'}
            </button>
          </>
        }
      >
        {modal && (
          <form id="requirement-form" onSubmit={save} className="space-y-3">
            <label className="block text-xs font-medium text-[#64748b]" htmlFor="requirement-title">
              Tên yêu cầu <span className="text-[#ef4444]">*</span>
            </label>
            <input
              id="requirement-title"
              autoFocus
              className="h-10 w-full rounded-md border border-[#e2e8f0] bg-transparent px-3 text-sm font-medium text-[#0f172a] outline-none placeholder:text-[#94a3b8] focus:border-[#3f76ff] dark:border-[#1e293b] dark:text-[#f8fafc]"
              placeholder="Ví dụ: Đăng nhập bằng email"
              maxLength={200}
              value={modal.title}
              onChange={(e) => setModal((m) => ({ ...m, title: e.target.value }))}
              aria-label="Tên yêu cầu"
            />
            <textarea
              className="min-h-[96px] w-full resize-y rounded-md border border-[#e2e8f0] bg-transparent px-3 py-2 text-sm text-[#334155] outline-none placeholder:text-[#94a3b8] focus:border-[#3f76ff] dark:border-[#1e293b] dark:text-[#cbd5e1]"
              placeholder="Mô tả / tiêu chí chấp nhận (không bắt buộc)"
              maxLength={5000}
              value={modal.description}
              onChange={(e) => setModal((m) => ({ ...m, description: e.target.value }))}
              aria-label="Mô tả yêu cầu"
            />
            <div className="flex items-center gap-2">
              <PlaneDropdown
                value={modal.priority}
                onChange={(val) => setModal((m) => ({ ...m, priority: val }))}
                variant="select"
                showSearch={false}
                ariaLabel="Mức ưu tiên"
                className="w-48"
                dropdownWidth="w-52"
                triggerClassName="h-8 py-1 rounded-lg"
                options={PRIORITIES.map((p) => ({
                  value: p.value,
                  label: `Ưu tiên: ${p.label}`,
                  icon: <PlanePriorityIcon priority={p.value} className="size-3.5" />,
                }))}
              />
            </div>
            <InlineError message={modalError} />
          </form>
        )}
      </Modal>

      <Modal
        open={canManageRequirements && Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Xóa yêu cầu"
        width="max-w-md"
        footer={
          <>
            <button type="button" className={buttonClass.neutral} onClick={() => setConfirmDelete(null)}>
              Hủy
            </button>
            <button type="button" className={buttonClass.danger} disabled={busy} onClick={remove}>
              Xóa
            </button>
          </>
        }
      >
        <p className="text-sm font-medium text-[#0f172a] dark:text-[#f8fafc]">Xóa yêu cầu {confirmDelete?.code}?</p>
        <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
          “{confirmDelete?.title}” sẽ bị ẩn khỏi danh sách. Lịch sử hoạt động vẫn được giữ lại.
        </p>
      </Modal>

      <Modal
        open={canAccept && Boolean(accepting)}
        onClose={closeAccept}
        title="Nghiệm thu yêu cầu"
        width="max-w-md"
        footer={
          <>
            <button type="button" className={buttonClass.neutral} onClick={closeAccept}>
              Hủy
            </button>
            <button type="button" className={buttonClass.primary} disabled={busy} onClick={accept}>
              Nghiệm thu
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm font-medium text-[#0f172a] dark:text-[#f8fafc]">
            Xác nhận {accepting?.code} “{accepting?.title}” đã đạt?
          </p>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
            Hiện có {accepting?.evidenceLinkCount ?? 0} minh chứng ở {accepting?.linkedTaskCount ?? 0} task. Sau khi nghiệm thu, yêu cầu bị khóa, không sửa được nữa.
          </p>
          <textarea
            className="min-h-[72px] w-full resize-y rounded-md border border-[#e2e8f0] bg-transparent px-3 py-2 text-sm text-[#334155] outline-none placeholder:text-[#94a3b8] focus:border-[#3f76ff] dark:border-[#1e293b] dark:text-[#cbd5e1]"
            placeholder="Nhận xét (không bắt buộc)"
            maxLength={2000}
            value={acceptComment}
            onChange={(e) => setAcceptComment(e.target.value)}
            aria-label="Nhận xét nghiệm thu"
          />
          {acceptError && <InlineError message={acceptError} />}
        </div>
      </Modal>
    </div>
  );
}
