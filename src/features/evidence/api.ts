import axios from 'utils/axios';
import { unwrapData, type Paginated } from 'src/features/shared/types/api';
import type {
  Evidence,
  EvidenceListParams,
  ReplaceEvidenceBody,
  RequirementOption,
  ReviewEvidenceBody,
  SubmitEvidenceBody,
  TaskOption,
  UpdateEvidenceBody,
} from './types';

const base = (projectId: string) => `/api/work/projects/${encodeURIComponent(projectId)}`;

/** Drop empty strings/undefined so the BE validation pipe never sees `status=""`. */
export function compactParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>;
}

export function buildUpdateFormData(body: UpdateEvidenceBody): FormData {
  const form = new FormData();
  if (body.title !== undefined) form.append('title', body.title);
  if (body.description !== undefined) form.append('description', body.description);
  if (body.url !== undefined) form.append('url', body.url);
  if (body.file) form.append('file', body.file);
  return form;
}

export async function listEvidence(
  projectId: string,
  params: EvidenceListParams,
  signal?: AbortSignal,
): Promise<Paginated<Evidence>> {
  const { data } = await axios.get<Paginated<Evidence>>(`${base(projectId)}/evidence`, {
    params: compactParams(params),
    signal,
    skipToast: true,
  });
  return unwrapData(data);
}

export async function getEvidence(projectId: string, evidenceId: string, signal?: AbortSignal): Promise<Evidence> {
  const { data } = await axios.get<Evidence>(`${base(projectId)}/evidence/${evidenceId}`, { signal, skipToast: true });
  return unwrapData(data);
}

export async function submitEvidence(projectId: string, body: SubmitEvidenceBody): Promise<Evidence> {
  const requirementIds = body.requirementIds?.length ? body.requirementIds : undefined;
  if (body.kind === 'LINK') {
    const { data } = await axios.post<Evidence>(
      `${base(projectId)}/evidence/link`,
      compactParams({
        title: body.title,
        description: body.description,
        taskId: body.taskId,
        requirementIds,
        url: body.url,
      }),
      { skipToast: true },
    );
    return unwrapData(data);
  }
  const form = new FormData();
  form.append('title', body.title);
  if (body.description) form.append('description', body.description);
  if (body.taskId) form.append('taskId', body.taskId);
  if (requirementIds) form.append('requirementIds', requirementIds.join(','));
  form.append('file', body.file);
  const { data } = await axios.post<Evidence>(`${base(projectId)}/evidence`, form, { skipToast: true });
  return unwrapData(data);
}

export async function updateEvidence(projectId: string, evidenceId: string, body: UpdateEvidenceBody): Promise<Evidence> {
  const payload = body.file ? buildUpdateFormData(body) : compactParams(body);
  const { data } = await axios.patch<Evidence>(`${base(projectId)}/evidence/${evidenceId}`, payload, { skipToast: true });
  return unwrapData(data);
}

export async function withdrawEvidence(projectId: string, evidenceId: string): Promise<Evidence> {
  const { data } = await axios.post<Evidence>(`${base(projectId)}/evidence/${evidenceId}/withdraw`, undefined, {
    skipToast: true,
  });
  return unwrapData(data);
}

export async function replaceEvidence(projectId: string, evidenceId: string, body: ReplaceEvidenceBody): Promise<Evidence> {
  const payload = body.file ? buildUpdateFormData(body) : compactParams(body);
  const { data } = await axios.post<Evidence>(`${base(projectId)}/evidence/${evidenceId}/replacements`, payload, {
    skipToast: true,
  });
  return unwrapData(data);
}

export async function reviewEvidence(projectId: string, evidenceId: string, body: ReviewEvidenceBody): Promise<Evidence> {
  const { data } = await axios.post<Evidence>(
    `${base(projectId)}/evidence/${evidenceId}/reviews`,
    compactParams({ decision: body.decision, comment: body.comment?.trim() }),
    { skipToast: true },
  );
  return unwrapData(data);
}

function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') return blob.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

/** The download needs the bearer token, so fetch as a blob instead of a plain `<a href>`. */
export async function downloadEvidenceFile(projectId: string, evidence: Pick<Evidence, 'id' | 'originalName'>): Promise<void> {
  let data: Blob;
  try {
    ({ data } = await axios.get<Blob>(`${base(projectId)}/evidence/${evidence.id}/file`, {
      responseType: 'blob',
      skipToast: true,
    }));
  } catch (error: unknown) {
    if (error instanceof Blob) {
      const text = await readBlobText(error);
      throw (() => {
        try {
          return JSON.parse(text) as unknown;
        } catch {
          return new Error(text || 'Không tải được tệp minh chứng');
        }
      })();
    }
    throw error;
  }
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = evidence.originalName || `evidence-${evidence.id}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function listTaskOptions(projectId: string, signal?: AbortSignal): Promise<TaskOption[]> {
  const { data } = await axios.get<Paginated<TaskOption>>(`${base(projectId)}/tasks`, {
    params: { limit: 100 },
    signal,
    skipToast: true,
  });
  return unwrapData<Paginated<TaskOption>>(data).items;
}

export async function listRequirementOptions(projectId: string, signal?: AbortSignal): Promise<RequirementOption[]> {
  const { data } = await axios.get<Paginated<RequirementOption>>(`${base(projectId)}/requirements`, {
    params: { limit: 100 },
    signal,
    skipToast: true,
  });
  return unwrapData<Paginated<RequirementOption>>(data).items;
}
