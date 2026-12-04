import axios from 'utils/axios';
import { unwrapData, type Paginated } from 'src/features/shared/types/api';
import type { Evidence } from 'src/features/evidence/types';
import type {
  DocumentListParams,
  ProjectDocument,
  UpdateDocumentBody,
  UploadDocumentBody,
  UseAsEvidenceBody,
} from './types';

const base = (projectId: string) => `/api/work/projects/${encodeURIComponent(projectId)}/documents`;

/** Drop empty strings/undefined so the BE validation pipe never sees blank filters. */
export function compactParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>;
}

export function buildDocumentFormData(body: UploadDocumentBody | UpdateDocumentBody): FormData {
  const form = new FormData();
  if (body.title !== undefined) form.append('title', body.title);
  if (body.description !== undefined) form.append('description', body.description);
  if (body.tags !== undefined) form.append('tags', body.tags.join(','));
  if (body.file) form.append('file', body.file);
  return form;
}

export async function listDocuments(
  projectId: string,
  params: DocumentListParams,
  signal?: AbortSignal,
): Promise<Paginated<ProjectDocument>> {
  const { data } = await axios.get<Paginated<ProjectDocument>>(base(projectId), {
    params: compactParams(params),
    signal,
    skipToast: true,
  });
  return unwrapData(data);
}

export async function getDocument(
  projectId: string,
  documentId: string,
  signal?: AbortSignal,
): Promise<ProjectDocument> {
  const { data } = await axios.get<ProjectDocument>(`${base(projectId)}/${documentId}`, {
    signal,
    skipToast: true,
  });
  return unwrapData(data);
}

export async function uploadDocument(projectId: string, body: UploadDocumentBody): Promise<ProjectDocument> {
  const form = buildDocumentFormData(body);
  const { data } = await axios.post<ProjectDocument>(base(projectId), form, { skipToast: true });
  return unwrapData(data);
}

export async function updateDocument(
  projectId: string,
  documentId: string,
  body: UpdateDocumentBody,
): Promise<ProjectDocument> {
  const form = buildDocumentFormData(body);
  const { data } = await axios.patch<ProjectDocument>(`${base(projectId)}/${documentId}`, form, {
    skipToast: true,
  });
  return unwrapData(data);
}

export async function deleteDocument(projectId: string, documentId: string): Promise<void> {
  await axios.delete(`${base(projectId)}/${documentId}`, { skipToast: true });
}

export async function createEvidenceFromDocument(
  projectId: string,
  documentId: string,
  body: UseAsEvidenceBody,
): Promise<Evidence> {
  const payload = compactParams({
    title: body.title?.trim() || undefined,
    description: body.description?.trim() || undefined,
    taskId: body.taskId || undefined,
    requirementIds: body.requirementIds?.length ? body.requirementIds : undefined,
  });
  const { data } = await axios.post<Evidence>(`${base(projectId)}/${documentId}/evidence`, payload, {
    skipToast: true,
  });
  return unwrapData(data);
}

export async function listDocumentEvidence(
  projectId: string,
  documentId: string,
  signal?: AbortSignal,
): Promise<Evidence[]> {
  const { data } = await axios.get<Evidence[]>(`${base(projectId)}/${documentId}/evidence`, {
    signal,
    skipToast: true,
  });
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

/** Bearer-authenticated blob download (same pattern as evidence). */
export async function downloadDocumentFile(
  projectId: string,
  doc: Pick<ProjectDocument, 'id' | 'originalName'>,
): Promise<void> {
  let data: Blob;
  try {
    ({ data } = await axios.get<Blob>(`${base(projectId)}/${doc.id}/file`, {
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
          return new Error(text || 'Không tải được tệp tài liệu');
        }
      })();
    }
    throw error;
  }
  const url = URL.createObjectURL(data);
  const link = globalThis.document.createElement('a');
  link.href = url;
  link.download = doc.originalName || `document-${doc.id}`;
  globalThis.document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
