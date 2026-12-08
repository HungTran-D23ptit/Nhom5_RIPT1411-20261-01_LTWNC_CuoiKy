import { ArrowDownTrayIcon, ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Modal } from 'src/features/shared/components/Modal';
import { PROJECT_PERMISSION, checkProjectPermission } from 'constants/projectPermissions';
import { useApiMutation } from 'src/features/shared/hooks/useApiMutation';
import { getErrorMessage, isAbortError } from 'src/features/shared/types/api';
import { downloadEvidenceFile, getEvidence, withdrawEvidence } from '../api';
import { useEvidenceProject } from '../context';
import type { Evidence, EvidenceAction } from '../types';
import { TYPE_LABELS, canPerform, evidenceCode, formatBytes, formatDateTime, lockReason } from '../utils';
import { EvidenceStatusBadge } from './EvidenceStatusBadge';
import { HistoryTimeline } from './HistoryTimeline';
import { REVIEW_DISCLAIMER, ReviewPanel } from './ReviewPanel';
import { RevisionForm, type RevisionMode } from './RevisionForm';

export interface EvidenceDetailDrawerProps {
  evidenceId: string | null;
  onClose: () => void;
  onOpen: (id: string) => void;
  onChanged: () => void;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-2 text-xs">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-slate-800 dark:text-slate-100">{children}</dd>
    </div>
  );
}

const actionBtn =
  'inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800';

export function EvidenceDetailDrawer({ evidenceId, onClose, onOpen, onChanged }: EvidenceDetailDrawerProps) {
  const { projectId, role, permissions, userId, taskLabel, requirementLabel, userLabel } = useEvidenceProject();
  const canSubmitEvidence = checkProjectPermission(permissions, PROJECT_PERMISSION.EVIDENCE_SUBMIT);
  const canReviewEvidence = checkProjectPermission(permissions, PROJECT_PERMISSION.EVIDENCE_REVIEW);
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revision, setRevision] = useState<RevisionMode | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setRevision(null);
    setConfirmWithdraw(false);
    if (!evidenceId) {
      setEvidence(null);
      return undefined;
    }
    const controller = new AbortController();
    setEvidence(null);
    setLoadError(null);
    getEvidence(projectId, evidenceId, controller.signal)
      .then((data) => !controller.signal.aborted && setEvidence(data))
      .catch((error: unknown) => {
        if (!controller.signal.aborted && !isAbortError(error)) setLoadError(getErrorMessage(error));
      });
    return () => controller.abort();
  }, [projectId, evidenceId]);

  const applyResult = (result: Evidence, message: string) => {
    toast.success(message);
    setRevision(null);
    setConfirmWithdraw(false);
    onChanged();
    if (result.id !== evidence?.id) onOpen(result.id);
    else setEvidence(result);
  };

  const withdraw = useApiMutation<void, Evidence>(() => withdrawEvidence(projectId, evidenceId ?? ''), {
    messages: { 409: 'Minh chứng không còn ở trạng thái có thể rút. Vui lòng tải lại.' },
    onSuccess: (result) => applyResult(result, 'Đã rút minh chứng'),
  });

  const ctx = { role, userId, permissions };
  const gate = (action: EvidenceAction) => (evidence ? { allowed: canPerform(action, evidence, ctx), reason: lockReason(action, evidence, ctx) } : { allowed: false, reason: null });

  const download = async () => {
    if (!evidence) return;
    setDownloading(true);
    try {
      await downloadEvidenceFile(projectId, evidence);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Không tải được tệp'));
    } finally {
      setDownloading(false);
    }
  };

  const title = evidence ? (
    <span className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-[11px] text-slate-400">{evidenceCode(evidence.id)}</span>
      <span className="truncate">{evidence.title}</span>
      <EvidenceStatusBadge status={evidence.status} />
    </span>
  ) : (
    'Chi tiết minh chứng'
  );

  return (
    <Modal open={evidenceId !== null} onClose={onClose} variant="drawer" size="lg" title={title}>
      {loadError && (
        <p role="alert" className="text-sm text-rose-600">
          {loadError}
        </p>
      )}
      {!evidence && !loadError && <p className="text-sm text-slate-400">Đang tải…</p>}
      {evidence && (
        <div className="space-y-5">
          {evidence.status === 'NEEDS_SUPPLEMENT' && evidence.reviewComment && (
            <div className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
              <b>Chủ dự án yêu cầu bổ sung:</b> {evidence.reviewComment}
            </div>
          )}
          {evidence.status === 'APPROVED' && (
            <div className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
              Minh chứng đã được xác nhận. {REVIEW_DISCLAIMER}
              {evidence.reviewComment && <span className="block">Nhận xét: {evidence.reviewComment}</span>}
            </div>
          )}

          <dl className="space-y-1.5">
            <Row label="Loại">{TYPE_LABELS[evidence.type]}</Row>
            {evidence.type === 'FILE' ? (
              <Row label="Tệp">
                {evidence.originalName ?? '—'} · {formatBytes(evidence.sizeBytes)}
              </Row>
            ) : (
              <Row label="Liên kết">
                <a href={evidence.url ?? '#'} target="_blank" rel="noreferrer noopener" className="break-all text-indigo-600 hover:underline">
                  {evidence.url}
                </a>
              </Row>
            )}
            <Row label="Task">{taskLabel(evidence.taskId)}</Row>
            <Row label="Yêu cầu">
              {evidence.requirementIds.length === 0 ? '—' : evidence.requirementIds.map((id) => <span key={id} className="block">{requirementLabel(id)}</span>)}
            </Row>
            <Row label="Người nộp">{userLabel(evidence.createdBy)}</Row>
            <Row label="Nộp lúc">{formatDateTime(evidence.createdAt)}</Row>
            <Row label="Phiên bản">v{evidence.version}</Row>
            {evidence.description && <Row label="Mô tả"><span className="whitespace-pre-wrap">{evidence.description}</span></Row>}
            {evidence.replacementOf && (
              <Row label="Thay thế cho">
                <button type="button" className="text-indigo-600 hover:underline" onClick={() => onOpen(evidence.replacementOf ?? '')}>
                  {evidenceCode(evidence.replacementOf)}
                </button>
              </Row>
            )}
            {evidence.replacedBy && (
              <Row label="Bản thay thế">
                <button type="button" className="text-indigo-600 hover:underline" onClick={() => onOpen(evidence.replacedBy ?? '')}>
                  {evidenceCode(evidence.replacedBy)}
                </button>
              </Row>
            )}
          </dl>

          <div className="flex flex-wrap gap-2">
            {evidence.type === 'FILE' ? (
              <button type="button" className={actionBtn} disabled={downloading || !gate('download').allowed} onClick={download}>
                <ArrowDownTrayIcon className="h-4 w-4" /> {downloading ? 'Đang tải…' : 'Tải tệp'}
              </button>
            ) : (
              <a href={evidence.url ?? '#'} target="_blank" rel="noreferrer noopener" className={actionBtn}>
                <ArrowTopRightOnSquareIcon className="h-4 w-4" /> Mở liên kết
              </a>
            )}
            {canSubmitEvidence &&
              (['edit', 'withdraw', 'replace'] as const).map((action) => {
                const { allowed, reason } = gate(action);
                if (!allowed) return null;
                const labels = { edit: 'Sửa', withdraw: 'Rút', replace: 'Thay thế' } as const;
                return (
                  <button
                    key={action}
                    type="button"
                    className={actionBtn}
                    disabled={withdraw.isPending}
                    title={reason ?? undefined}
                    onClick={() => (action === 'withdraw' ? setConfirmWithdraw(true) : setRevision(action))}
                  >
                    {labels[action]}
                  </button>
                );
              })}
          </div>

          {confirmWithdraw && (
            <div role="alertdialog" aria-label="Xác nhận rút" className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs dark:border-rose-500/30 dark:bg-rose-500/10">
              <p>Rút minh chứng này? Minh chứng đã rút sẽ không còn được duyệt và không thể sửa lại.</p>
              {withdraw.error && <p className="text-rose-600">{withdraw.error.message}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" className="rounded-md px-3 py-1 font-medium text-slate-600 hover:bg-white" onClick={() => setConfirmWithdraw(false)}>
                  Không
                </button>
                <button
                  type="button"
                  disabled={withdraw.isPending}
                  onClick={() => void withdraw.mutate()}
                  className="rounded-md bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {withdraw.isPending ? 'Đang rút…' : 'Rút minh chứng'}
                </button>
              </div>
            </div>
          )}

          {revision && (
            <RevisionForm
              key={`${evidence.id}-${revision}`}
              mode={revision}
              projectId={projectId}
              evidence={evidence}
              onCancel={() => setRevision(null)}
              onDone={(result) => applyResult(result, revision === 'edit' ? 'Đã cập nhật minh chứng' : 'Đã gửi bản thay thế')}
            />
          )}

          {canReviewEvidence &&
            (evidence.status === 'SUBMITTED' ? (
              <ReviewPanel projectId={projectId} evidence={evidence} onReviewed={(result) => applyResult(result, 'Đã lưu kết quả duyệt')} />
            ) : (
              <p className="text-[11px] text-slate-400">Chỉ duyệt được minh chứng ở trạng thái Chờ duyệt.</p>
            ))}

          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Lịch sử</h3>
            <HistoryTimeline evidence={evidence} />
          </section>
        </div>
      )}
    </Modal>
  );
}
