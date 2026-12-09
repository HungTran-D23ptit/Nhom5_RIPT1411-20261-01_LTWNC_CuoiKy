import axios from 'utils/axios';
import { compactParams } from 'src/features/evidence/api';
import { unwrapData, type Paginated } from 'src/features/shared/types/api';
import {
  isEvidencePolicyMode,
  type ProjectApprovalPolicy,
  type ReviewTaskResultBody,
  type SubmitTaskResultBody,
  type TaskResult,
  type TaskResultListParams,
} from './types';

const base = (projectId: string, taskId: string) =>
  `/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/results`;

export async function listTaskResults(
  projectId: string,
  taskId: string,
  params: TaskResultListParams,
  signal?: AbortSignal,
): Promise<Paginated<TaskResult>> {
  const { data } = await axios.get<Paginated<TaskResult>>(base(projectId, taskId), {
    params: compactParams(params),
    signal,
    skipToast: true,
  });
  return unwrapData(data);
}

export async function submitTaskResult(
  projectId: string,
  taskId: string,
  body: SubmitTaskResultBody,
): Promise<TaskResult> {
  const { data } = await axios.post<TaskResult>(
    base(projectId, taskId),
    compactParams({
      summary: body.summary.trim(),
      links: body.links?.length ? body.links : undefined,
      evidenceIds: body.evidenceIds?.length ? body.evidenceIds : undefined,
    }),
    { skipToast: true },
  );
  return unwrapData(data);
}

export async function reviewTaskResult(
  projectId: string,
  taskId: string,
  resultId: string,
  body: ReviewTaskResultBody,
): Promise<TaskResult> {
  const { data } = await axios.post<TaskResult>(
    `${base(projectId, taskId)}/${encodeURIComponent(resultId)}/reviews`,
    compactParams({
      decision: body.decision,
      reason: body.reason?.trim() || undefined,
    }),
    { skipToast: true },
  );
  return unwrapData(data);
}

export async function getProjectPolicy(
  projectId: string,
  signal?: AbortSignal,
): Promise<ProjectApprovalPolicy> {
  const { data } = await axios.get<unknown>(
    `/api/projects/${encodeURIComponent(projectId)}/policies/evidence`,
    { signal, skipToast: true },
  );
  const payload = (unwrapData(data) ?? {}) as Record<string, unknown>;
  return {
    mode: isEvidencePolicyMode(payload.mode) ? payload.mode : 'OPTIONAL',
    supplementDeadlineHours:
      typeof payload.supplementDeadlineHours === 'number' ? payload.supplementDeadlineHours : undefined,
    requireOwnerApproval: typeof payload.requireOwnerApproval === 'boolean' ? payload.requireOwnerApproval : true,
    allowSelfApproval: typeof payload.allowSelfApproval === 'boolean' ? payload.allowSelfApproval : false,
  };
}
