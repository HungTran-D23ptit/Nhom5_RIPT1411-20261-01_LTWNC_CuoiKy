import { PROJECT_PERMISSION, checkProjectPermission } from 'constants/projectPermissions';
import type { ProjectRole } from 'src/features/shared/types/project';
import type { EvidencePolicyMode, TaskResult, TaskResultStatus } from './types';

export const MAX_SUMMARY_LENGTH = 4000;
export const MAX_LINKS = 10;
export const MAX_EVIDENCE_IDS = 20;
export const MAX_REVIEW_REASON_LENGTH = 2000;

/** MongoDB ObjectId used by board-service task / result ids. */
export const MONGO_OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

export const isMongoObjectId = (value: unknown): value is string =>
  typeof value === 'string' && MONGO_OBJECT_ID_RE.test(value);

export const STATUS_LABELS: Record<TaskResultStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt (Done)',
  CHANGES_REQUESTED: 'Yêu cầu chỉnh sửa',
};

export const STATUS_TONES: Record<TaskResultStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  APPROVED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  CHANGES_REQUESTED: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
};

export const POLICY_LABELS: Record<EvidencePolicyMode, string> = {
  OPTIONAL: 'Tùy chọn',
  BEFORE_APPROVAL: 'Trước khi duyệt',
  SUPPLEMENT_AFTER_APPROVAL: 'Bổ sung sau duyệt',
};

export const POLICY_HINTS: Record<EvidencePolicyMode, string> = {
  OPTIONAL: 'Có thể nộp kết quả mà không bắt buộc kèm minh chứng.',
  BEFORE_APPROVAL: 'Phải đính kèm minh chứng trước khi nộp / trước khi task được duyệt Done.',
  SUPPLEMENT_AFTER_APPROVAL: 'Được nộp thêm minh chứng sau khi task hoàn thành trong thời hạn cho phép.',
};

/** Approving a result marks the task Done; evidence review remains a separate flow. */
export const RESULT_REVIEW_DISCLAIMER =
  'Duyệt kết quả sẽ đánh dấu task Done. Xác nhận minh chứng là quy trình riêng và không thay thế bước này.';

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

export const shortUserId = (id: string | null | undefined): string => (id ? `#${id.slice(-6)}` : '—');

export interface TaskResultPermissionContext {
  role: ProjectRole | null;
  userId: string | null;
  permissions?: readonly string[];
  allowSelfApproval?: boolean;
}

export function canSubmitResult(
  ctx: TaskResultPermissionContext,
  options: { hasPending: boolean } = { hasPending: false },
): boolean {
  const hasSubmitPerm =
    ctx.permissions !== undefined
      ? checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.RESULT_SUBMIT)
      : ctx.role === 'OWNER' || ctx.role === 'MEMBER';
  if (!hasSubmitPerm) return false;
  return !options.hasPending;
}

export function canReviewResult(result: TaskResult, ctx: TaskResultPermissionContext): boolean {
  const hasReviewPerm =
    ctx.role === 'OWNER' ||
    (ctx.permissions !== undefined
      ? checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.RESULT_REVIEW)
      : false);
  if (!hasReviewPerm || !ctx.userId) return false;
  if (result.submittedBy === ctx.userId && !ctx.allowSelfApproval) return false;
  return result.status === 'PENDING';
}

export function submitLockReason(
  ctx: TaskResultPermissionContext,
  options: { hasPending: boolean },
): string | null {
  if (canSubmitResult(ctx, options)) return null;
  if (ctx.permissions !== undefined && !checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.RESULT_SUBMIT)) {
    return 'Vai trò của bạn chưa được cấp quyền nộp kết quả công việc';
  }
  if (ctx.role === 'VIEWER' || ctx.role === null) return 'Người xem chỉ có quyền đọc';
  if (options.hasPending) return 'Đang có kết quả chờ duyệt — không thể nộp thêm';
  return 'Không khả dụng';
}

export function reviewLockReason(result: TaskResult, ctx: TaskResultPermissionContext): string | null {
  if (canReviewResult(result, ctx)) return null;
  const hasReviewPerm =
    ctx.role === 'OWNER' ||
    (ctx.permissions !== undefined
      ? checkProjectPermission(ctx.permissions, PROJECT_PERMISSION.RESULT_REVIEW)
      : false);
  if (!hasReviewPerm) {
    return ctx.permissions !== undefined
      ? 'Bạn chưa được cấp quyền duyệt kết quả'
      : 'Chỉ Chủ dự án được duyệt kết quả';
  }
  if (ctx.userId && result.submittedBy === ctx.userId && !ctx.allowSelfApproval) {
    return 'Bạn không thể tự duyệt kết quả của mình';
  }
  if (result.status !== 'PENDING') return 'Kết quả này đã được xử lý';
  return 'Không khả dụng';
}

export type ValidationResult = { ok: true } | { ok: false; message: string };

export function validateSummary(value: string): ValidationResult {
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, message: 'Vui lòng nhập tóm tắt kết quả' };
  if (trimmed.length > MAX_SUMMARY_LENGTH) {
    return { ok: false, message: `Tóm tắt tối đa ${MAX_SUMMARY_LENGTH} ký tự` };
  }
  return { ok: true };
}

/** Same URL rules as evidence: http(s) + real domain (TLD). */
export function validateResultUrl(value: string): ValidationResult {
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
    return { ok: false, message: 'Tên miền không hợp lệ (ví dụ: https://github.com/...)' };
  }
  return { ok: true };
}

export function validateLinks(links: string[]): ValidationResult {
  if (links.length > MAX_LINKS) return { ok: false, message: `Tối đa ${MAX_LINKS} liên kết` };
  for (const link of links) {
    const result = validateResultUrl(link);
    if (!result.ok) return result;
  }
  return { ok: true };
}

export function validateReviewReason(decision: 'APPROVED' | 'CHANGES_REQUESTED', reason: string): ValidationResult {
  const trimmed = reason.trim();
  if (decision === 'CHANGES_REQUESTED' && !trimmed) {
    return { ok: false, message: 'Vui lòng nêu lý do yêu cầu chỉnh sửa' };
  }
  if (trimmed.length > MAX_REVIEW_REASON_LENGTH) {
    return { ok: false, message: `Lý do tối đa ${MAX_REVIEW_REASON_LENGTH} ký tự` };
  }
  return { ok: true };
}

/** Prefer a 24-hex Mongo id on the issue, otherwise `backendTaskId`. */
export function resolveBackendTaskId(issue: { id?: unknown; backendTaskId?: unknown } | null | undefined): string {
  if (!issue) return '';
  if (isMongoObjectId(issue.id)) return issue.id;
  if (isMongoObjectId(issue.backendTaskId)) return issue.backendTaskId;
  return '';
}
