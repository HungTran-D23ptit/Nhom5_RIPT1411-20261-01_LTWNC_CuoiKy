import { memo } from 'react';
import type { Evidence, ReviewDecision } from '../types';
import { useEvidenceProject } from '../context';
import { TYPE_LABELS, evidenceCode, formatBytes, formatDateTime } from '../utils';

interface TimelineEntry {
  key: string;
  at: string;
  title: string;
  detail: string | null;
  by: string | null;
}

/**
 * The BE keeps only the latest review and clears it on edit, so the decision follows from the status:
 * only APPROVED evidence can be replaced, only SUBMITTED/NEEDS_SUPPLEMENT evidence can be withdrawn.
 */
export function reviewDecisionOf(evidence: Pick<Evidence, 'status'>): ReviewDecision | null {
  switch (evidence.status) {
    case 'APPROVED':
    case 'REPLACED':
      return 'APPROVED';
    case 'NEEDS_SUPPLEMENT':
    case 'WITHDRAWN':
      return 'NEEDS_SUPPLEMENT';
    case 'SUBMITTED':
      return null;
  }
}

/** Merges stored revisions with the current version and the latest review into one newest-first list. */
export function buildTimeline(evidence: Evidence): TimelineEntry[] {
  const describe = (rev: { type: Evidence['type']; url?: string | null; originalName?: string | null; sizeBytes?: number | null }) =>
    rev.type === 'LINK' ? `${TYPE_LABELS.LINK}: ${rev.url ?? '—'}` : `${TYPE_LABELS.FILE}: ${rev.originalName ?? '—'} (${formatBytes(rev.sizeBytes)})`;

  // Each revision is a snapshot of the version that was superseded at `changedAt`.
  const snapshots = [...evidence.history, evidence];
  const first = snapshots[0] ?? evidence;
  const entries: TimelineEntry[] = [
    {
      key: 'created',
      at: evidence.createdAt,
      title: `${evidence.replacementOf ? `Nộp bản thay thế cho ${evidenceCode(evidence.replacementOf)}` : 'Nộp minh chứng'} — v${first.version} “${first.title}”`,
      detail: describe(first),
      by: evidence.createdBy,
    },
  ];
  evidence.history.forEach((rev, index) => {
    const next = snapshots[index + 1] ?? evidence;
    entries.push({
      key: `v${rev.version}`,
      at: rev.changedAt,
      title: `Cập nhật lên v${next.version} — “${next.title}”`,
      detail: describe(next),
      by: rev.changedBy,
    });
  });
  const decision = reviewDecisionOf(evidence);
  if (evidence.reviewedAt && decision) {
    entries.push({
      key: 'review',
      at: evidence.reviewedAt,
      title: `Chủ dự án: ${decision === 'APPROVED' ? 'Đã xác nhận' : 'Yêu cầu bổ sung'}`,
      detail: evidence.reviewComment ?? null,
      by: evidence.reviewedBy ?? null,
    });
  }
  if (evidence.status === 'WITHDRAWN' || evidence.status === 'REPLACED') {
    entries.push({
      key: 'closed',
      at: evidence.updatedAt,
      title:
        evidence.status === 'WITHDRAWN'
          ? 'Người nộp đã rút minh chứng'
          : `Được thay thế bởi ${evidence.replacedBy ? evidenceCode(evidence.replacedBy) : 'bản mới'}`,
      detail: null,
      by: evidence.status === 'WITHDRAWN' ? evidence.createdBy : null,
    });
  }
  return entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

function HistoryTimelineImpl({ evidence }: { evidence: Evidence }) {
  const { userLabel } = useEvidenceProject();
  const entries = buildTimeline(evidence);
  return (
    <ol className="relative space-y-3 border-l border-slate-200 pl-4 dark:border-slate-700">
      {entries.map((entry) => (
        <li key={entry.key} className="relative">
          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-indigo-500 dark:border-[#0f172a]" />
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{entry.title}</p>
          {entry.detail && <p className="break-all text-[11px] text-slate-500">{entry.detail}</p>}
          <p className="text-[10px] text-slate-400">
            {formatDateTime(entry.at)} · {userLabel(entry.by)}
          </p>
        </li>
      ))}
    </ol>
  );
}

export const HistoryTimeline = memo(HistoryTimelineImpl);
