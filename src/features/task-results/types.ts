import type { PageParams } from 'src/features/shared/types/api';

/** Mirrors board-service `task-results/schemas/task-result.schema.ts`. */
export const TASK_RESULT_STATUSES = ['PENDING', 'APPROVED', 'CHANGES_REQUESTED'] as const;
export type TaskResultStatus = (typeof TASK_RESULT_STATUSES)[number];

export const TASK_RESULT_DECISIONS = ['APPROVED', 'CHANGES_REQUESTED'] as const;
export type TaskResultDecision = (typeof TASK_RESULT_DECISIONS)[number];

export const EVIDENCE_POLICY_MODES = ['OPTIONAL', 'BEFORE_APPROVAL', 'SUPPLEMENT_AFTER_APPROVAL'] as const;
export type EvidencePolicyMode = (typeof EVIDENCE_POLICY_MODES)[number];

export interface ProjectApprovalPolicy {
  mode: EvidencePolicyMode;
  supplementDeadlineHours?: number;
  requireOwnerApproval: boolean;
  allowSelfApproval: boolean;
}

export interface TaskResultEvidenceSnapshot {
  evidenceId: string;
  title: string;
  type: string;
  status: string;
  version: number;
  documentId: string | null;
}

export interface TaskResultReview {
  decision: TaskResultDecision;
  reason: string | null;
  reviewedBy: string;
  reviewedAt: string;
}

export interface TaskResult {
  id: string;
  projectId: string;
  taskId: string;
  attempt: number;
  summary: string;
  links: string[];
  evidence: TaskResultEvidenceSnapshot[];
  evidencePolicy: EvidencePolicyMode;
  submittedBy: string;
  status: TaskResultStatus;
  review: TaskResultReview | null;
  createdAt: string;
  updatedAt: string;
}

/** Filters accepted by `GET .../tasks/:taskId/results` (TaskResultQueryDto). */
export interface TaskResultQuery {
  status?: TaskResultStatus;
}

export type TaskResultListParams = TaskResultQuery & PageParams;

export interface SubmitTaskResultBody {
  summary: string;
  links?: string[];
  evidenceIds?: string[];
}

export interface ReviewTaskResultBody {
  decision: TaskResultDecision;
  reason?: string;
}

export function isTaskResultStatus(value: unknown): value is TaskResultStatus {
  return typeof value === 'string' && (TASK_RESULT_STATUSES as readonly string[]).includes(value);
}

export function isTaskResultDecision(value: unknown): value is TaskResultDecision {
  return typeof value === 'string' && (TASK_RESULT_DECISIONS as readonly string[]).includes(value);
}

export function isEvidencePolicyMode(value: unknown): value is EvidencePolicyMode {
  return typeof value === 'string' && (EVIDENCE_POLICY_MODES as readonly string[]).includes(value);
}

export function isTaskResult(value: unknown): value is TaskResult {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.projectId === 'string' &&
    typeof v.taskId === 'string' &&
    typeof v.attempt === 'number' &&
    typeof v.summary === 'string' &&
    typeof v.submittedBy === 'string' &&
    isTaskResultStatus(v.status) &&
    isEvidencePolicyMode(v.evidencePolicy)
  );
}
