import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import { useApiMutation } from 'src/features/shared/hooks/useApiMutation';
import { reviewEvidence } from '../api';
import type { Evidence, ReviewEvidenceBody } from '../types';
import { MAX_REVIEW_COMMENT_LENGTH } from '../utils';

export interface ReviewPanelProps {
  projectId: string;
  evidence: Evidence;
  onReviewed: (evidence: Evidence) => void;
}

export const REVIEW_DISCLAIMER = 'Xác nhận minh chứng không tự động hoàn thành task.';

/** Rendered only for the project Owner (wrapped in RoleGate by the drawer). */
export function ReviewPanel({ projectId, evidence, onReviewed }: ReviewPanelProps) {
  const [comment, setComment] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const mutation = useApiMutation<ReviewEvidenceBody, Evidence>((body) => reviewEvidence(projectId, evidence.id, body), {
    messages: { 409: 'Minh chứng này đã được xử lý hoặc đã bị người nộp sửa/rút. Vui lòng tải lại.' },
    onSuccess: (result) => {
      setComment('');
      onReviewed(result);
    },
  });

  const submit = (decision: ReviewEvidenceBody['decision']) => {
    if (decision === 'NEEDS_SUPPLEMENT' && !comment.trim()) {
      setLocalError('Vui lòng ghi rõ nội dung cần bổ sung');
      return;
    }
    setLocalError(null);
    void mutation.mutate({ decision, comment: comment.trim() || undefined });
  };

  return (
    <section aria-label="Duyệt minh chứng" className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/5">
      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Chủ dự án duyệt minh chứng</p>
      <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
        <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
        {REVIEW_DISCLAIMER} Task vẫn cần được duyệt hoàn thành riêng.
      </p>
      <label htmlFor="review-comment" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
        Nhận xét <span className="font-normal text-slate-400">(bắt buộc khi yêu cầu bổ sung)</span>
      </label>
      <textarea
        id="review-comment"
        rows={2}
        value={comment}
        maxLength={MAX_REVIEW_COMMENT_LENGTH}
        onChange={(e) => setComment(e.target.value)}
        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-[#0b1220]"
      />
      {(localError || mutation.error) && (
        <p role="alert" className="text-xs text-rose-600">
          {localError ?? mutation.error?.message}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={mutation.isPending}
          onClick={() => submit('NEEDS_SUPPLEMENT')}
          className="rounded-md border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:text-rose-300"
        >
          Yêu cầu bổ sung
        </button>
        <button
          type="button"
          disabled={mutation.isPending}
          onClick={() => submit('APPROVED')}
          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          Xác nhận minh chứng
        </button>
      </div>
    </section>
  );
}
