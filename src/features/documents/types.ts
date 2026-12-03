import type { PageParams } from 'src/features/shared/types/api';
import type { Evidence } from 'src/features/evidence/types';

/** Mirrors board-service `DocumentSortField`. */
export const DOCUMENT_SORT_FIELDS = ['createdAt', 'updatedAt', 'title', 'sizeBytes'] as const;
export type DocumentSortField = (typeof DOCUMENT_SORT_FIELDS)[number];

export const DOCUMENT_SORT_ORDERS = ['asc', 'desc'] as const;
export type DocumentSortOrder = (typeof DOCUMENT_SORT_ORDERS)[number];

export interface DocumentRevision {
  version: number;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  changedBy: string;
  changedAt: string;
}

/** Mirrors board-service `DocumentResponse`. */
export interface ProjectDocument {
  id: string;
  projectId: string;
  title: string;
  description: string;
  tags: string[];
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  version: number;
  history: DocumentRevision[];
  createdAt: string;
  updatedAt: string;
}

/** Filters accepted by `GET /work/projects/:projectId/documents` (DocumentQueryDto). */
export interface DocumentQuery {
  q?: string;
  mimeType?: string;
  tag?: string;
  uploadedBy?: string;
  uploadedFrom?: string;
  uploadedTo?: string;
  sortBy?: DocumentSortField;
  order?: DocumentSortOrder;
}

export type DocumentListParams = DocumentQuery & PageParams;

export interface DocumentFilterState {
  q: string;
  mimeType: string;
  tag: string;
  mine: boolean;
  uploadedFrom: string;
  uploadedTo: string;
  sortBy: DocumentSortField;
  order: DocumentSortOrder;
}

export interface UploadDocumentBody {
  title: string;
  description?: string;
  tags?: string[];
  file: File;
}

export interface UpdateDocumentBody {
  title?: string;
  description?: string;
  tags?: string[];
  file?: File;
}

export interface UseAsEvidenceBody {
  title?: string;
  description?: string;
  taskId?: string;
  requirementIds?: string[];
}

export type DocumentEvidenceRef = Evidence;

export type DocumentAction = 'upload' | 'edit' | 'delete' | 'download' | 'useAsEvidence';

export function isDocumentSortField(value: unknown): value is DocumentSortField {
  return typeof value === 'string' && (DOCUMENT_SORT_FIELDS as readonly string[]).includes(value);
}

export function isProjectDocument(value: unknown): value is ProjectDocument {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.title === 'string' &&
    typeof v.uploadedBy === 'string' &&
    typeof v.originalName === 'string' &&
    typeof v.mimeType === 'string' &&
    typeof v.sizeBytes === 'number'
  );
}
