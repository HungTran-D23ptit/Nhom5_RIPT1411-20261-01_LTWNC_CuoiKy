import { memo } from 'react';
import type { EvidenceStatus } from '../types';
import { STATUS_LABELS, STATUS_TONES } from '../utils';

function EvidenceStatusBadgeImpl({ status }: { status: EvidenceStatus }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export const EvidenceStatusBadge = memo(EvidenceStatusBadgeImpl);
