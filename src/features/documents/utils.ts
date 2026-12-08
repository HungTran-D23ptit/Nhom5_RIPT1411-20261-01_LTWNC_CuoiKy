import type { ProjectRole } from 'src/features/shared/types/project';
import { PROJECT_PERMISSION, checkProjectPermission } from 'constants/projectPermissions';
import type { EvidenceStatus } from 'src/features/evidence/types';
import type {
  DocumentAction,
  DocumentFilterState,
  DocumentQuery,
  DocumentSortField,
  ProjectDocument,
} from './types';

export const MAX_DOCUMENT_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_TITLE_LENGTH = 160;
export const MAX_DESCRIPTION_LENGTH = 4000;
export const MAX_TAG_LENGTH = 30;
export const MAX_TAGS = 10;

/** Same whitelist as board-service `MIME_EXTENSIONS`. */
export const ALLOWED_DOCUMENT_MIME_TYPES: Readonly<Record<string, string>> = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'text/plain': 'TXT',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
  'application/zip': 'ZIP',
};

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'docx',
  'xlsx',
  'pptx',
  'zip',
  'txt',
] as const;

export const DOCUMENT_FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.docx,.xlsx,.pptx,.zip,.txt';

/** Evidence statuses that lock delete / file replace (ACTIVE_EVIDENCE_STATUSES on BE). */
export const ACTIVE_EVIDENCE_STATUSES: ReadonlySet<EvidenceStatus> = new Set([
  'SUBMITTED',
  'NEEDS_SUPPLEMENT',
  'APPROVED',
]);

export const SORT_LABELS: Record<DocumentSortField, string> = {
  createdAt: 'Ngày tải lên',
  updatedAt: 'Ngày cập nhật',
  title: 'Tiêu đề',
  sizeBytes: 'Dung lượng',
};

export const MIME_FILTER_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'application/pdf', label: 'PDF' },
  { value: 'image/jpeg', label: 'JPG / JPEG' },
  { value: 'image/png', label: 'PNG' },
  { value: 'text/plain', label: 'TXT' },
  {
    value: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    label: 'DOCX',
  },
  {
    value: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    label: 'XLSX',
  },
  {
    value: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    label: 'PPTX',
  },
  { value: 'application/zip', label: 'ZIP' },
];

export const documentCode = (id: string): string => `DOC-${id.slice(-6).toUpperCase()}`;

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  return `${value.toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

export const shortUserId = (id: string | null | undefined): string => (id ? `#${id.slice(-6)}` : '—');

export function mimeLabel(mimeType: string | null | undefined): string {
  if (!mimeType) return '—';
  return ALLOWED_DOCUMENT_MIME_TYPES[mimeType] ?? mimeType;
}

export function fileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx < 0) return '';
  return name.slice(idx + 1).toLowerCase();
}

export interface DocumentPermissionContext {
  role: ProjectRole | null;
  userId: string | null;
  permissions?: readonly string[];
}

export function canPerform(
  action: DocumentAction,
  document: ProjectDocument | null,
  ctx: DocumentPermissionContext,
): boolean {
  if (ctx.permissions !== undefined) {
    switch (action) {
      case 'upload':
        return checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.DOCUMENT_UPLOAD);
      case 'useAsEvidence':
        return checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.EVIDENCE_SUBMIT);
      case 'download':
        return checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.DOCUMENT_READ);
      case 'edit':
        if (!document) return false;
        if (!checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.DOCUMENT_UPLOAD)) return false;
        if (ctx.role === 'OWNER') return true;
        return ctx.userId !== null && document.uploadedBy === ctx.userId;
      case 'delete':
        if (!document) return false;
        return checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.DOCUMENT_DELETE);
    }
  }
  const isWriter = ctx.role === 'OWNER' || ctx.role === 'MEMBER';
  switch (action) {
    case 'upload':
    case 'useAsEvidence':
      return isWriter;
    case 'download':
      return ctx.role !== null;
    case 'edit':
    case 'delete':
      if (!document || !isWriter) return false;
      if (ctx.role === 'OWNER') return true;
      return ctx.userId !== null && document.uploadedBy === ctx.userId;
  }
}

export function lockReason(
  action: DocumentAction,
  document: ProjectDocument | null,
  ctx: DocumentPermissionContext,
): string | null {
  if (canPerform(action, document, ctx)) return null;
  if (ctx.role === 'VIEWER') return 'Người xem chỉ có quyền đọc';
  if (action === 'edit' || action === 'delete') {
    return 'Chỉ Chủ dự án hoặc người tải lên mới thao tác được';
  }
  return 'Không khả dụng';
}

/** Delete / replace-file are locked when any linked evidence is still active. */
export function hasActiveEvidenceRefs(
  refs: ReadonlyArray<{ status: EvidenceStatus }> | null | undefined,
): boolean {
  if (!refs?.length) return false;
  return refs.some((item) => ACTIVE_EVIDENCE_STATUSES.has(item.status));
}

export function activeEvidenceLockMessage(count: number): string {
  return `Không thể xóa: đang có ${count} minh chứng đang hoạt động (Chờ duyệt / Cần bổ sung / Đã xác nhận) tham chiếu tài liệu này.`;
}

export type ValidationResult = { ok: true } | { ok: false; message: string };

export function validateDocumentFile(file: File | null | undefined): ValidationResult {
  if (!file) return { ok: false, message: 'Vui lòng chọn tệp tài liệu' };
  const ext = fileExtension(file.name);
  const mimeOk = file.type in ALLOWED_DOCUMENT_MIME_TYPES;
  const extOk = (ALLOWED_DOCUMENT_EXTENSIONS as readonly string[]).includes(ext);
  if (!mimeOk && !extOk) {
    return {
      ok: false,
      message: 'Định dạng không hỗ trợ. Chỉ nhận PDF, JPG, PNG, DOCX, XLSX, PPTX, ZIP, TXT',
    };
  }
  if (file.size > MAX_DOCUMENT_FILE_BYTES) return { ok: false, message: 'Tệp vượt quá 10 MB' };
  if (file.size === 0) return { ok: false, message: 'Tệp rỗng' };
  return { ok: true };
}

export function validateTitle(value: string): ValidationResult {
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, message: 'Vui lòng nhập tiêu đề' };
  if (trimmed.length > MAX_TITLE_LENGTH) return { ok: false, message: `Tiêu đề tối đa ${MAX_TITLE_LENGTH} ký tự` };
  return { ok: true };
}

export function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of raw.split(',')) {
    const tag = part.trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
  }
  return tags;
}

export function validateTags(tags: string[]): ValidationResult {
  if (tags.length > MAX_TAGS) return { ok: false, message: `Tối đa ${MAX_TAGS} thẻ` };
  if (tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
    return { ok: false, message: `Mỗi thẻ tối đa ${MAX_TAG_LENGTH} ký tự` };
  }
  return { ok: true };
}

/* ---------------------------------- filters ---------------------------------- */

export const INITIAL_FILTERS: DocumentFilterState = {
  q: '',
  mimeType: '',
  tag: '',
  mine: false,
  uploadedFrom: '',
  uploadedTo: '',
  sortBy: 'createdAt',
  order: 'desc',
};

export type FilterAction =
  | { type: 'set'; field: Exclude<keyof DocumentFilterState, 'mine'>; value: string }
  | { type: 'toggleMine' }
  | { type: 'reset' };

export function filtersReducer(state: DocumentFilterState, action: FilterAction): DocumentFilterState {
  switch (action.type) {
    case 'set':
      if (state[action.field] === action.value) return state;
      return { ...state, [action.field]: action.value };
    case 'toggleMine':
      return { ...state, mine: !state.mine };
    case 'reset':
      return INITIAL_FILTERS;
  }
}

export const countActiveFilters = (state: DocumentFilterState): number => {
  const defaults = INITIAL_FILTERS;
  let count = 0;
  if (state.q !== defaults.q) count += 1;
  if (state.mimeType !== defaults.mimeType) count += 1;
  if (state.tag !== defaults.tag) count += 1;
  if (state.mine !== defaults.mine) count += 1;
  if (state.uploadedFrom !== defaults.uploadedFrom) count += 1;
  if (state.uploadedTo !== defaults.uploadedTo) count += 1;
  if (state.sortBy !== defaults.sortBy || state.order !== defaults.order) count += 1;
  return count;
};

export type DateRangeError = 'range' | null;

export const dateRangeError = (state: Pick<DocumentFilterState, 'uploadedFrom' | 'uploadedTo'>): DateRangeError =>
  state.uploadedFrom && state.uploadedTo && state.uploadedFrom > state.uploadedTo ? 'range' : null;

const startOfDayIso = (day: string): string => new Date(`${day}T00:00:00`).toISOString();
const endOfDayIso = (day: string): string => new Date(`${day}T23:59:59.999`).toISOString();

export function toDocumentQuery(state: DocumentFilterState, userId: string | null): DocumentQuery {
  const query: DocumentQuery = {
    sortBy: state.sortBy,
    order: state.order,
  };
  if (state.q.trim()) query.q = state.q.trim();
  if (state.mimeType) query.mimeType = state.mimeType;
  if (state.tag.trim()) query.tag = state.tag.trim();
  if (state.mine && userId) query.uploadedBy = userId;
  if (!dateRangeError(state)) {
    if (state.uploadedFrom) query.uploadedFrom = startOfDayIso(state.uploadedFrom);
    if (state.uploadedTo) query.uploadedTo = endOfDayIso(state.uploadedTo);
  }
  return query;
}
