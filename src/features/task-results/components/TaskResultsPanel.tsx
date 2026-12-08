import { ExclamationTriangleIcon, InformationCircleIcon, PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAuthContext } from 'app/contexts/auth/context';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { listEvidence } from 'src/features/evidence/api';
import type { Evidence } from 'src/features/evidence/types';
import { STATUS_LABELS as EVIDENCE_STATUS_LABELS } from 'src/features/evidence/utils';
import { Pager } from 'src/features/shared/components/Pager';
import { useApiMutation } from 'src/features/shared/hooks/useApiMutation';
import { usePaginatedQuery } from 'src/features/shared/hooks/usePaginatedQuery';
import { useProjectRole } from 'src/features/shared/hooks/useProjectRole';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import { getErrorMessage } from 'src/features/shared/types/api';
import { getProjectPolicy, listTaskResults, reviewTaskResult, submitTaskResult } from '../api';
import type {
  EvidencePolicyMode,
  ProjectApprovalPolicy,
  ReviewTaskResultBody,
  SubmitTaskResultBody,
  TaskResult,
  TaskResultListParams,
  TaskResultQuery,
  TaskResultStatus,
} from '../types';
import {
  MAX_LINKS,
  MAX_REVIEW_REASON_LENGTH,
  MAX_SUMMARY_LENGTH,
  POLICY_HINTS,
  POLICY_LABELS,
  RESULT_REVIEW_DISCLAIMER,
  STATUS_LABELS,
  STATUS_TONES,
  canReviewResult,
  canSubmitResult,
  formatDateTime,
  reviewLockReason,
  shortUserId,
  submitLockReason,
  validateLinks,
  validateResultUrl,
  validateReviewReason,
  validateSummary,
} from '../utils';

export interface TaskResultsPanelProps {
  projectId: string;
  taskId: string;
  blocked?: boolean;
  onChanged?: () => void;
}

const PAGE_SIZE = 10;
const PREREQUISITE_MESSAGE = 'Công việc còn tiền đề chưa hoàn thành.';

function StatusBadge({ status }: { status: TaskResultStatus }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

function PolicyNotice({ mode }: { mode?: EvidencePolicyMode | null }) {
  return (
    <div className="flex gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
      <InformationCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-1">
        <p className="font-semibold">Chính sách minh chứng khi nộp kết quả</p>
        {mode ? (
          <p>
            Chính sách hiện tại của lần nộp gần nhất: <b>{POLICY_LABELS[mode]}</b> — {POLICY_HINTS[mode]}
          </p>
        ) : (
          <ul className="list-disc space-y-0.5 pl-4">
            <li>
              <b>Tùy chọn</b>: có thể nộp kết quả mà không bắt buộc kèm minh chứng.
            </li>
            <li>
              <b>Trước khi duyệt</b>: phải đính kèm minh chứng trước khi task được duyệt Done.
            </li>
            <li>
              <b>Bổ sung sau duyệt</b>: được nộp thêm minh chứng sau khi task hoàn thành trong thời hạn cho phép.
            </li>
          </ul>
        )}
        <p>Nếu vi phạm chính sách của dự án, hệ thống sẽ từ chối và hiển thị lý do.</p>
      </div>
    </div>
  );
}

function SubmitResultForm({
  projectId,
  taskId,
  disabled,
  lockReason,
  onSubmitted,
}: {
  projectId: string;
  taskId: string;
  disabled: boolean;
  lockReason: string | null;
  onSubmitted: () => void;
}) {
  const [summary, setSummary] = useState('');
  const [linkDraft, setLinkDraft] = useState('');
  const [links, setLinks] = useState<string[]>([]);
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  const [evidenceOptions, setEvidenceOptions] = useState<Evidence[]>([]);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (disabled) return undefined;
    const controller = new AbortController();
    setEvidenceLoading(true);
    listEvidence(projectId, { taskId, page: 1, limit: 100 }, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) setEvidenceOptions(page.items);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setEvidenceOptions([]);
          setLocalError(getErrorMessage(err, 'Không tải được danh sách minh chứng'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setEvidenceLoading(false);
      });
    return () => controller.abort();
  }, [projectId, taskId, disabled]);

  const mutation = useApiMutation<SubmitTaskResultBody, TaskResult>(
    (body) => submitTaskResult(projectId, taskId, body),
    {
      messages: {
        409: 'Task đã Done, đang chờ duyệt, hoặc chưa hoàn thành điều kiện tiên quyết. Vui lòng tải lại.',
        400: 'Yêu cầu không hợp lệ — kiểm tra minh chứng theo chính sách dự án.',
        403: 'Bạn không có quyền nộp kết quả cho task này.',
      },
      onSuccess: () => {
        toast.success('Đã nộp kết quả để Chủ dự án duyệt');
        setSummary('');
        setLinks([]);
        setLinkDraft('');
        setEvidenceIds([]);
        setLocalError(null);
        onSubmitted();
      },
    },
  );

  const addLink = () => {
    const trimmed = linkDraft.trim();
    if (!trimmed) return;
    const check = validateResultUrl(trimmed);
    if (!check.ok) {
      setLocalError(check.message);
      return;
    }
    if (links.includes(trimmed)) {
      setLocalError('Liên kết đã được thêm');
      return;
    }
    if (links.length >= MAX_LINKS) {
      setLocalError(`Tối đa ${MAX_LINKS} liên kết`);
      return;
    }
    setLinks((prev) => [...prev, trimmed]);
    setLinkDraft('');
    setLocalError(null);
  };

  const toggleEvidence = (id: string) => {
    setEvidenceIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSubmit = () => {
    if (disabled) return;

    const summaryCheck = validateSummary(summary);
    if (!summaryCheck.ok) {
      setLocalError(summaryCheck.message);
      return;
    }
    const linksCheck = validateLinks(links);
    if (!linksCheck.ok) {
      setLocalError(linksCheck.message);
      return;
    }
    setLocalError(null);
    void mutation.mutate({
      summary: summary.trim(),
      links: links.length ? links : undefined,
      evidenceIds: evidenceIds.length ? evidenceIds : undefined,
    });
  };

  return (
    <div
      role="form"
      aria-label="Nộp kết quả task"
      className="space-y-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 dark:border-[#1e293b] dark:bg-[#0c111d]"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc]">Nộp kết quả để duyệt</p>
        {lockReason && <span className="text-[11px] text-[#94a3b8]">{lockReason}</span>}
      </div>

      <label htmlFor="task-result-summary" className="block text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8]">
        Tóm tắt kết quả <span className="text-rose-500">*</span>
      </label>
      <textarea
        id="task-result-summary"
        rows={3}
        value={summary}
        disabled={disabled || mutation.isPending}
        maxLength={MAX_SUMMARY_LENGTH}
        onChange={(e) => setSummary(e.target.value)}
        placeholder="Mô tả những gì đã hoàn thành..."
        className="w-full rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-2 text-xs text-[#0f172a] disabled:opacity-60 dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc]"
      />

      <div className="space-y-1.5">
        <label htmlFor="task-result-link" className="block text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8]">
          Liên kết kèm theo <span className="font-normal text-[#94a3b8]">(tuỳ chọn, tối đa {MAX_LINKS})</span>
        </label>
        <div className="flex gap-2">
          <input
            id="task-result-link"
            type="url"
            value={linkDraft}
            disabled={disabled || mutation.isPending}
            onChange={(e) => setLinkDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                addLink();
              }
            }}
            placeholder="https://..."
            className="h-8 flex-1 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-xs disabled:opacity-60 dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc]"
          />
          <button
            type="button"
            disabled={disabled || mutation.isPending}
            onClick={addLink}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e2e8f0] px-2.5 text-xs font-semibold text-[#3f76ff] hover:bg-white disabled:opacity-60 dark:border-[#1e293b]"
          >
            <PlusIcon className="h-3.5 w-3.5" /> Thêm
          </button>
        </div>
        {links.length > 0 && (
          <ul className="space-y-1">
            {links.map((link) => (
              <li
                key={link}
                className="flex items-center justify-between gap-2 rounded-md bg-white px-2 py-1 text-[11px] dark:bg-[#131b2e]"
              >
                <a href={link} target="_blank" rel="noreferrer" className="truncate text-[#3f76ff] hover:underline">
                  {link}
                </a>
                <button
                  type="button"
                  aria-label={`Xóa liên kết ${link}`}
                  disabled={disabled || mutation.isPending}
                  onClick={() => setLinks((prev) => prev.filter((item) => item !== link))}
                  className="rounded p-0.5 text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-rose-600 dark:hover:bg-[#1e293b]"
                >
                  <XMarkIcon className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8]">
          Minh chứng gắn với task{' '}
          <span className="font-normal text-[#94a3b8]">
            {evidenceLoading ? '(đang tải...)' : `(${evidenceOptions.length} mục)`}
          </span>
        </p>
        {evidenceOptions.length === 0 && !evidenceLoading ? (
          <p className="text-[11px] text-[#94a3b8]">Chưa có minh chứng gắn task này. Bạn có thể nộp riêng ở trang Minh chứng.</p>
        ) : (
          <ul className="max-h-32 space-y-1 overflow-y-auto rounded-md border border-[#e2e8f0] bg-white p-2 dark:border-[#1e293b] dark:bg-[#131b2e]">
            {evidenceOptions.map((item) => {
              const checked = evidenceIds.includes(item.id);
              const label =
                item.status in EVIDENCE_STATUS_LABELS
                  ? EVIDENCE_STATUS_LABELS[item.status as keyof typeof EVIDENCE_STATUS_LABELS]
                  : item.status;
              return (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-start gap-2 text-[11px] text-[#0f172a] dark:text-[#f8fafc]">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled || mutation.isPending}
                      onChange={() => toggleEvidence(item.id)}
                      className="mt-0.5 h-3.5 w-3.5 rounded border-[#cbd5e1] text-[#3f76ff]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{item.title}</span>
                      <span className="ml-1 text-[#94a3b8]">
                        · {item.type} · {label} · v{item.version}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {(localError || mutation.error) && (
        <p role="alert" className="text-xs text-rose-600">
          {localError ?? mutation.error?.message}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={disabled || mutation.isPending}
          title={lockReason ?? undefined}
          onClick={handleSubmit}
          className="rounded-lg bg-[#3f76ff] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2b64f3] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {mutation.isPending ? 'Đang nộp...' : 'Nộp kết quả'}
        </button>
      </div>
    </div>
  );
}

function ReviewResultForm({
  projectId,
  taskId,
  result,
  blocked,
  onReviewed,
}: {
  projectId: string;
  taskId: string;
  result: TaskResult;
  blocked: boolean;
  onReviewed: () => void;
}) {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const mutation = useApiMutation<ReviewTaskResultBody, TaskResult>(
    (body) => reviewTaskResult(projectId, taskId, result.id, body),
    {
      messages: {
        409: 'Kết quả đã được xử lý hoặc chưa đủ điều kiện duyệt (minh chứng / phụ thuộc). Vui lòng tải lại.',
        403: 'Bạn không có quyền duyệt kết quả này.',
        400: 'Yêu cầu không hợp lệ — lý do bắt buộc khi yêu cầu chỉnh sửa.',
      },
      onSuccess: (_result, body) => {
        toast.success(body.decision === 'APPROVED' ? 'Đã duyệt kết quả — task chuyển Done' : 'Đã yêu cầu chỉnh sửa');
        setReason('');
        setLocalError(null);
        onReviewed();
      },
    },
  );

  const submit = (decision: ReviewTaskResultBody['decision']) => {
    if (blocked && decision === 'APPROVED') return;
    const check = validateReviewReason(decision, reason);
    if (!check.ok) {
      setLocalError(check.message);
      return;
    }
    setLocalError(null);
    void mutation.mutate({
      decision,
      reason: reason.trim() || undefined,
    });
  };

  return (
    <section
      aria-label={`Duyệt kết quả lần ${result.attempt}`}
      className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/5"
    >
      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Duyệt kết quả (lần #{result.attempt})</p>
      <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
        <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
        {RESULT_REVIEW_DISCLAIMER}
      </p>
      <label htmlFor={`review-reason-${result.id}`} className="block text-xs font-medium text-slate-700 dark:text-slate-200">
        Lý do / nhận xét <span className="font-normal text-slate-400">(bắt buộc khi yêu cầu chỉnh sửa)</span>
      </label>
      <textarea
        id={`review-reason-${result.id}`}
        rows={2}
        value={reason}
        maxLength={MAX_REVIEW_REASON_LENGTH}
        disabled={mutation.isPending}
        onChange={(e) => setReason(e.target.value)}
        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-[#0b1220]"
      />
      {(localError || mutation.error) && (
        <p role="alert" className="text-xs text-rose-600">
          {localError ?? mutation.error?.message}
        </p>
      )}
      {blocked && <p className="text-xs text-amber-800 dark:text-amber-300">{PREREQUISITE_MESSAGE}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={mutation.isPending}
          onClick={() => submit('CHANGES_REQUESTED')}
          className="rounded-md border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:text-rose-300"
        >
          Yêu cầu chỉnh sửa
        </button>
        <button
          type="button"
          disabled={mutation.isPending || blocked}
          onClick={() => submit('APPROVED')}
          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          Duyệt Done
        </button>
      </div>
    </section>
  );
}

function ResultHistoryItem({
  result,
  projectId,
  taskId,
  canReview,
  lockReason,
  blocked,
  onReviewed,
}: {
  result: TaskResult;
  projectId: string;
  taskId: string;
  canReview: boolean;
  lockReason: string | null;
  blocked: boolean;
  onReviewed: () => void;
}) {
  return (
    <article className="space-y-2 rounded-lg border border-[#e2e8f0] bg-white p-3 dark:border-[#1e293b] dark:bg-[#0c111d]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">Lần #{result.attempt}</span>
          <StatusBadge status={result.status} />
          <span className="text-[11px] text-[#94a3b8]">
            {POLICY_LABELS[result.evidencePolicy]} · {formatDateTime(result.createdAt)}
          </span>
        </div>
        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Người nộp {shortUserId(result.submittedBy)}</span>
      </div>

      <p className="whitespace-pre-wrap text-xs text-[#475569] dark:text-[#cbd5e1]">{result.summary}</p>

      {result.links.length > 0 && (
        <ul className="space-y-0.5">
          {result.links.map((link) => (
            <li key={link}>
              <a href={link} target="_blank" rel="noreferrer" className="break-all text-[11px] text-[#3f76ff] hover:underline">
                {link}
              </a>
            </li>
          ))}
        </ul>
      )}

      {result.evidence.length > 0 && (
        <div className="rounded-md bg-[#f8fafc] px-2 py-1.5 dark:bg-[#131b2e]">
          <p className="mb-1 text-[11px] font-medium text-[#64748b]">Minh chứng đính kèm</p>
          <ul className="space-y-0.5 text-[11px] text-[#475569] dark:text-[#cbd5e1]">
            {result.evidence.map((ev) => (
              <li key={ev.evidenceId}>
                {ev.title} · {ev.type} · {ev.status} · v{ev.version}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.review && (
        <div className="rounded-md border border-[#e2e8f0] px-2 py-1.5 text-[11px] dark:border-[#1e293b]">
          <p className="font-medium text-[#0f172a] dark:text-[#f8fafc]">
            Đã duyệt bởi {shortUserId(result.review.reviewedBy)} · {formatDateTime(result.review.reviewedAt)}
          </p>
          {result.review.reason && (
            <p className="mt-0.5 text-[#64748b] dark:text-[#94a3b8]">Lý do: {result.review.reason}</p>
          )}
        </div>
      )}

      {canReview ? (
        <ReviewResultForm projectId={projectId} taskId={taskId} result={result} blocked={blocked} onReviewed={onReviewed} />
      ) : (
        result.status === 'PENDING' &&
        lockReason && <p className="text-[11px] text-[#94a3b8]">{lockReason}</p>
      )}
    </article>
  );
}

export function TaskResultsPanel({ projectId, taskId, blocked = false, onChanged }: TaskResultsPanelProps) {
  const { user: authUser } = useAuthContext();
  const {
    role,
    permissions,
    userId,
    isLoading: roleLoading,
    error: roleError,
    hasPermission,
  } = useProjectRole(projectId);
  const currentUserId = userId ?? (typeof authUser?.id === 'string' ? authUser.id : null);
  const canSubmitPermission = hasPermission(PROJECT_PERMISSION.RESULT_SUBMIT);
  const canReviewPermission = role === 'OWNER' || hasPermission(PROJECT_PERMISSION.RESULT_REVIEW);

  const [projectPolicy, setProjectPolicy] = useState<ProjectApprovalPolicy | null>(null);
  const [statusFilter, setStatusFilter] = useState<TaskResultStatus | ''>('');

  useEffect(() => {
    if (!projectId) {
      setProjectPolicy(null);
      return undefined;
    }
    const controller = new AbortController();
    Promise.resolve(getProjectPolicy(projectId, controller.signal))
      .then((policy) => {
        if (!controller.signal.aborted) setProjectPolicy(policy ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setProjectPolicy(null);
      });
    return () => controller.abort();
  }, [projectId]);

  const query = useMemo<TaskResultQuery>(() => (statusFilter ? { status: statusFilter } : {}), [statusFilter]);

  const fetcher = useCallback(
    (params: TaskResultListParams, signal: AbortSignal) => listTaskResults(projectId, taskId, params, signal),
    [projectId, taskId],
  );

  const list = usePaginatedQuery<TaskResult, TaskResultQuery>(fetcher, {
    params: query,
    limit: PAGE_SIZE,
    enabled: Boolean(projectId && taskId),
  });

  const allowSelfApproval = Boolean(projectPolicy?.allowSelfApproval);
  const permissionCtx = useMemo(
    () => ({ role, userId: currentUserId, permissions, allowSelfApproval }),
    [role, currentUserId, permissions, allowSelfApproval],
  );
  const hasPending = list.items.some((item) => item.status === 'PENDING');
  const latestPolicy = list.items[0]?.evidencePolicy ?? projectPolicy?.mode ?? null;
  const canSubmit = canSubmitResult(permissionCtx, { hasPending });
  const submitReason = submitLockReason(permissionCtx, { hasPending });
  const resultChanged = () => {
    list.refetch();
    onChanged?.();
  };

  if (!projectId || !taskId) {
    return (
      <p className="py-4 text-center text-xs text-[#94a3b8]">
        Task chưa liên kết với backend — không thể tải lịch sử kết quả.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <PolicyNotice mode={latestPolicy} />

      {roleError && (
        <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs text-rose-700">
          {roleError}
        </p>
      )}

      {canSubmitPermission && (
        <SubmitResultForm
          projectId={projectId}
          taskId={taskId}
          disabled={!canSubmit || roleLoading || blocked}
          lockReason={blocked ? PREREQUISITE_MESSAGE : submitReason}
          onSubmitted={resultChanged}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc]">Lịch sử nộp kết quả</p>
        <div className="flex items-center gap-1.5 text-[11px] text-[#64748b]">
          <span>Lọc</span>
          <PlaneDropdown
            variant="select"
            ariaLabel="Lọc trạng thái kết quả"
            align="right"
            showSearch={false}
            value={statusFilter}
            onChange={(val) => setStatusFilter((val || '') as TaskResultStatus | '')}
            className="min-w-[136px]"
            dropdownWidth="w-48"
            triggerClassName="h-7 rounded-md px-2 py-1 text-[11px]"
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'PENDING', label: 'Chờ duyệt' },
              { value: 'APPROVED', label: 'Đã duyệt' },
              { value: 'CHANGES_REQUESTED', label: 'Yêu cầu chỉnh sửa' },
            ]}
          />
        </div>
      </div>

      {list.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
        >
          <span>{list.error}</span>
          <button type="button" onClick={list.refetch} className="font-semibold underline">
            Thử lại
          </button>
        </div>
      )}

      {list.isLoading && <p className="py-3 text-center text-xs text-[#94a3b8]">Đang tải lịch sử...</p>}

      {list.isEmpty && <p className="py-4 text-center text-xs text-[#94a3b8]">Chưa có lần nộp kết quả nào.</p>}

      <div className="max-h-72 space-y-2 overflow-y-auto">
        {list.items.map((result) => {
          const reviewable = canReviewResult(result, permissionCtx);
          return (
            <ResultHistoryItem
              key={result.id}
              result={result}
              projectId={projectId}
              taskId={taskId}
              canReview={reviewable}
              lockReason={canReviewPermission ? reviewLockReason(result, permissionCtx) : null}
              blocked={blocked}
              onReviewed={resultChanged}
            />
          );
        })}
      </div>

      {list.meta.total > 0 && (
        <Pager meta={list.meta} page={list.page} onChange={list.setPage} disabled={list.isLoading} />
      )}
    </div>
  );
}
