import { PROJECT_PERMISSION, checkProjectPermission } from 'constants/projectPermissions';
import type { ProjectRole } from 'src/features/shared/types/project';
import type { Evidence, EvidenceAction, EvidenceFilterState, EvidenceQuery, EvidenceStatus, EvidenceType } from './types';

export const MAX_EVIDENCE_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_TITLE_LENGTH = 160;
export const MAX_DESCRIPTION_LENGTH = 4000;
export const MAX_REVIEW_COMMENT_LENGTH = 2000;

/** Same whitelist as `ALLOWED_EVIDENCE_MIME_TYPES` in the board-service controller. */
export const ALLOWED_EVIDENCE_MIME_TYPES: Readonly<Record<string, string>> = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'text/plain': 'TXT',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
};
export const EVIDENCE_FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.txt,.docx,.xlsx';

export const STATUS_LABELS: Record<EvidenceStatus, string> = {
  SUBMITTED: 'Chờ duyệt',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  APPROVED: 'Đã xác nhận',
  WITHDRAWN: 'Đã rút',
  REPLACED: 'Đã thay thế',
};

export const STATUS_TONES: Record<EvidenceStatus, string> = {
  SUBMITTED: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  NEEDS_SUPPLEMENT: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
  APPROVED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  WITHDRAWN: 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300',
  REPLACED: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
};

export const TYPE_LABELS: Record<EvidenceType, string> = { FILE: 'Tệp', LINK: 'Liên kết' };

export const evidenceCode = (id: string): string => `EV-${id.slice(-6).toUpperCase()}`;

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

export interface EvidencePermissionContext {
  role: ProjectRole | null;
  userId: string | null;
  permissions?: readonly string[];
}

export function canPerform(action: EvidenceAction, evidence: Evidence, ctx: EvidencePermissionContext): boolean {
  const isCreator = ctx.userId !== null && evidence.createdBy === ctx.userId;
  if (ctx.permissions !== undefined) {
    const canSubmit = checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.EVIDENCE_SUBMIT);
    const canReview = checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.EVIDENCE_REVIEW);
    switch (action) {
      case 'download':
        return evidence.type === 'FILE' && ctx.role !== null;
      case 'edit':
      case 'withdraw':
        return canSubmit && isCreator && (evidence.status === 'SUBMITTED' || evidence.status === 'NEEDS_SUPPLEMENT');
      case 'replace':
        return canSubmit && isCreator && evidence.status === 'APPROVED';
      case 'review':
        return canReview && evidence.status === 'SUBMITTED';
    }
  }
  const isWriter = ctx.role === 'OWNER' || ctx.role === 'MEMBER';
  switch (action) {
    case 'download':
      return evidence.type === 'FILE' && ctx.role !== null;
    case 'edit':
    case 'withdraw':
      return isWriter && isCreator && (evidence.status === 'SUBMITTED' || evidence.status === 'NEEDS_SUPPLEMENT');
    case 'replace':
      return isWriter && isCreator && evidence.status === 'APPROVED';
    case 'review':
      return ctx.role === 'OWNER' && evidence.status === 'SUBMITTED';
  }
}

export function lockReason(action: EvidenceAction, evidence: Evidence, ctx: EvidencePermissionContext): string | null {
  if (canPerform(action, evidence, ctx)) return null;
  if (action === 'review') {
    const hasReviewPerm =
      ctx.permissions !== undefined
        ? checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.EVIDENCE_REVIEW)
        : ctx.role === 'OWNER';
    if (!hasReviewPerm) {
      return ctx.permissions !== undefined
        ? 'Bạn chưa được cấp quyền duyệt minh chứng'
        : 'Chỉ Chủ dự án được xác nhận minh chứng';
    }
    return 'Chỉ duyệt được minh chứng đang chờ duyệt';
  }
  if (ctx.permissions !== undefined && !checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.EVIDENCE_SUBMIT)) {
    return 'Bạn chưa được cấp quyền nộp hoặc chỉnh sửa minh chứng';
  }
  if (ctx.role === 'VIEWER') return 'Người xem chỉ có quyền đọc';
  if (ctx.userId !== evidence.createdBy) return 'Chỉ người nộp mới thao tác được';
  if (action === 'replace') return 'Chỉ thay thế được minh chứng đã xác nhận';
  if (action === 'edit' || action === 'withdraw') return 'Chỉ sửa/rút khi đang chờ duyệt hoặc cần bổ sung';
  return 'Không khả dụng';
}

export type ValidationResult = { ok: true } | { ok: false; message: string };

export function validateEvidenceFile(file: File | null | undefined): ValidationResult {
  if (!file) return { ok: false, message: 'Vui lòng chọn tệp minh chứng' };
  if (!(file.type in ALLOWED_EVIDENCE_MIME_TYPES)) {
    return { ok: false, message: 'Định dạng không hỗ trợ. Chỉ nhận PDF, JPG, PNG, TXT, DOCX, XLSX' };
  }
  if (file.size > MAX_EVIDENCE_FILE_BYTES) return { ok: false, message: 'Tệp vượt quá 10 MB' };
  if (file.size === 0) return { ok: false, message: 'Tệp rỗng' };
  return { ok: true };
}

/** class-validator `IsUrl({ protocols: ['http','https'], require_protocol: true })` also requires a TLD. */
export function validateEvidenceUrl(value: string): ValidationResult {
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, message: 'Vui lòng nhập đường dẫn' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, message: 'Đường dẫn không hợp lệ' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, message: 'Chỉ chấp nhận liên kết http hoặc https' };
  }
  if (!/^[^.]+(\.[^.]+)+$/.test(parsed.hostname)) {
    return { ok: false, message: 'Tên miền không hợp lệ (ví dụ: https://drive.google.com/...)' };
  }
  return { ok: true };
}

export function validateTitle(value: string): ValidationResult {
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, message: 'Vui lòng nhập tiêu đề' };
  if (trimmed.length > MAX_TITLE_LENGTH) return { ok: false, message: `Tiêu đề tối đa ${MAX_TITLE_LENGTH} ký tự` };
  return { ok: true };
}

/* ---------------------------------- filters ---------------------------------- */

export const INITIAL_FILTERS: EvidenceFilterState = {
  search: '',
  status: '',
  type: '',
  taskId: '',
  requirementId: '',
  mine: false,
  createdFrom: '',
  createdTo: '',
};

export type FilterAction =
  | { type: 'set'; field: Exclude<keyof EvidenceFilterState, 'mine'>; value: string }
  | { type: 'toggleMine' }
  | { type: 'reset' };

export function filtersReducer(state: EvidenceFilterState, action: FilterAction): EvidenceFilterState {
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

export const countActiveFilters = (state: EvidenceFilterState): number =>
  (Object.keys(INITIAL_FILTERS) as Array<keyof EvidenceFilterState>).filter((key) => state[key] !== INITIAL_FILTERS[key])
    .length;

const startOfDayIso = (day: string): string => new Date(`${day}T00:00:00`).toISOString();
const endOfDayIso = (day: string): string => new Date(`${day}T23:59:59.999`).toISOString();

export type DateRangeError = 'range' | null;

export const dateRangeError = (state: Pick<EvidenceFilterState, 'createdFrom' | 'createdTo'>): DateRangeError =>
  state.createdFrom && state.createdTo && state.createdFrom > state.createdTo ? 'range' : null;

/** Server-side part of the filters; text search stays on the client because the BE has no `q` parameter. */
export function toEvidenceQuery(state: EvidenceFilterState, userId: string | null): EvidenceQuery {
  const query: EvidenceQuery = {};
  if (state.status) query.status = state.status;
  if (state.type) query.type = state.type;
  if (state.taskId) query.taskId = state.taskId;
  if (state.requirementId) query.requirementId = state.requirementId;
  if (state.mine && userId) query.createdBy = userId;
  if (!dateRangeError(state)) {
    if (state.createdFrom) query.createdFrom = startOfDayIso(state.createdFrom);
    if (state.createdTo) query.createdTo = endOfDayIso(state.createdTo);
  }
  return query;
}

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

export function matchesSearch(evidence: Evidence, search: string): boolean {
  const needle = normalize(search.trim());
  if (!needle) return true;
  const haystack = [evidence.title, evidence.description ?? '', evidence.originalName ?? '', evidenceCode(evidence.id)]
    .map(normalize)
    .join(' ');
  return haystack.includes(needle);
}
