import type { PageParams } from 'src/features/shared/types/api';

/** Mirrors board-service `requirements-evidence/schemas/evidence.schema.ts`. */
export const EVIDENCE_STATUSES = ['SUBMITTED', 'NEEDS_SUPPLEMENT', 'APPROVED', 'WITHDRAWN', 'REPLACED'] as const;
export type EvidenceStatus = (typeof EVIDENCE_STATUSES)[number];

export const EVIDENCE_TYPES = ['FILE', 'LINK'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export type ReviewDecision = Extract<EvidenceStatus, 'APPROVED' | 'NEEDS_SUPPLEMENT'>;

export interface EvidenceRevision {
  version: number;
  title: string;
  description?: string | null;
  type: EvidenceType;
  url?: string | null;
  originalName?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  changedBy: string;
  changedAt: string;
}

export interface Evidence {
  id: string;
  projectId: string;
  taskId?: string | null;
  requirementIds: string[];
  title: string;
  description?: string | null;
  type: EvidenceType;
  url?: string | null;
  originalName?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  documentId?: string | null;
  documentVersion?: number | null;
  createdBy: string;
  status: EvidenceStatus;
  reviewComment?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  replacementOf?: string | null;
  replacedBy?: string | null;
  version: number;
  history: EvidenceRevision[];
  createdAt: string;
  updatedAt: string;
}

/** Filters accepted by `GET /work/projects/:projectId/evidence` (EvidenceQueryDto). */
export interface EvidenceQuery {
  status?: EvidenceStatus;
  type?: EvidenceType;
  taskId?: string;
  requirementId?: string;
  createdBy?: string;
  createdFrom?: string;
  createdTo?: string;
}

export type EvidenceListParams = EvidenceQuery & PageParams;

/** UI filter state: server filters + client-side text search (BE has no `q`). */
export interface EvidenceFilterState {
  search: string;
  status: EvidenceStatus | '';
  type: EvidenceType | '';
  taskId: string;
  requirementId: string;
  mine: boolean;
  createdFrom: string;
  createdTo: string;
}

interface EvidenceMetaBody {
  title: string;
  description?: string;
  taskId?: string;
  requirementIds?: string[];
}

export interface SubmitFileEvidenceBody extends EvidenceMetaBody {
  kind: 'FILE';
  file: File;
}

export interface SubmitLinkEvidenceBody extends EvidenceMetaBody {
  kind: 'LINK';
  url: string;
}

/** Discriminated union: the `kind` decides endpoint and encoding (multipart vs JSON). */
export type SubmitEvidenceBody = SubmitFileEvidenceBody | SubmitLinkEvidenceBody;

/** EvidenceUpdateDto: at least one field; never both `file` and `url`. */
export interface UpdateEvidenceBody {
  title?: string;
  description?: string;
  url?: string;
  file?: File;
}

export type ReplaceEvidenceBody = UpdateEvidenceBody & ({ file: File; url?: never } | { url: string; file?: never });

export interface ReviewEvidenceBody {
  decision: ReviewDecision;
  comment?: string;
}

export interface TaskOption {
  id: string;
  code: string | null;
  title: string | null;
  status: string;
}

export interface RequirementOption {
  id: string;
  code: string;
  title: string;
  accepted: boolean;
}

export type EvidenceAction = 'edit' | 'withdraw' | 'replace' | 'review' | 'download';

export function isEvidenceStatus(value: unknown): value is EvidenceStatus {
  return typeof value === 'string' && (EVIDENCE_STATUSES as readonly string[]).includes(value);
}

export function isEvidenceType(value: unknown): value is EvidenceType {
  return typeof value === 'string' && (EVIDENCE_TYPES as readonly string[]).includes(value);
}

export function isEvidence(value: unknown): value is Evidence {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.title === 'string' &&
    typeof v.createdBy === 'string' &&
    isEvidenceStatus(v.status) &&
    isEvidenceType(v.type)
  );
}
