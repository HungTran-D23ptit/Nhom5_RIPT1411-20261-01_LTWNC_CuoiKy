import { describe, expect, it } from 'vitest';
import { isEvidencePolicyMode, isTaskResult, isTaskResultStatus } from './types';
import type { TaskResult } from './types';
import {
  canReviewResult,
  canSubmitResult,
  isMongoObjectId,
  resolveBackendTaskId,
  reviewLockReason,
  submitLockReason,
  validateLinks,
  validateResultUrl,
  validateReviewReason,
  validateSummary,
} from './utils';

const OWNER_ID = 'user-owner-000001';
const MEMBER_ID = 'user-member-00002';

function makeResult(overrides: Partial<TaskResult> = {}): TaskResult {
  return {
    id: '665f00000000000000res001',
    projectId: 'proj-1',
    taskId: '665f00000000000000task01',
    attempt: 1,
    summary: 'Đã xong API đăng nhập',
    links: ['https://github.com/org/repo/pull/1'],
    evidence: [],
    evidencePolicy: 'OPTIONAL',
    submittedBy: MEMBER_ID,
    status: 'PENDING',
    review: null,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

const owner = { role: 'OWNER' as const, userId: OWNER_ID };
const member = { role: 'MEMBER' as const, userId: MEMBER_ID };
const viewer = { role: 'VIEWER' as const, userId: 'viewer-1' };

describe('permissions', () => {
  it('lets OWNER/MEMBER submit unless a pending result already exists', () => {
    expect(canSubmitResult(member, { hasPending: false })).toBe(true);
    expect(canSubmitResult(owner, { hasPending: false })).toBe(true);
    expect(canSubmitResult(member, { hasPending: true })).toBe(false);
    expect(canSubmitResult(viewer, { hasPending: false })).toBe(false);
    expect(submitLockReason(viewer, { hasPending: false })).toBe('Người xem chỉ có quyền đọc');
    expect(submitLockReason(member, { hasPending: true })).toBe('Đang có kết quả chờ duyệt — không thể nộp thêm');
  });

  it('lets only a different Owner review PENDING results', () => {
    const pending = makeResult();
    expect(canReviewResult(pending, owner)).toBe(true);
    expect(canReviewResult(pending, member)).toBe(false);
    expect(canReviewResult(pending, { role: 'OWNER', userId: MEMBER_ID })).toBe(false);
    expect(canReviewResult(makeResult({ status: 'APPROVED' }), owner)).toBe(false);
    expect(reviewLockReason(pending, member)).toBe('Chỉ Chủ dự án được duyệt kết quả');
    expect(reviewLockReason(pending, { role: 'OWNER', userId: MEMBER_ID })).toBe(
      'Bạn không thể tự duyệt kết quả của mình',
    );
  });

  it('supports allowSelfApproval policy and custom roles with result.review permission', () => {
    const ownerSubmission = makeResult({ submittedBy: OWNER_ID });
    expect(canReviewResult(ownerSubmission, { ...owner, allowSelfApproval: false })).toBe(false);
    expect(canReviewResult(ownerSubmission, { ...owner, allowSelfApproval: true })).toBe(true);
    expect(reviewLockReason(ownerSubmission, { ...owner, allowSelfApproval: true })).toBeNull();

    const reviewer = { role: 'MEMBER' as const, userId: MEMBER_ID, permissions: ['result.review'] };
    expect(canReviewResult(ownerSubmission, reviewer)).toBe(true);
    expect(canReviewResult(makeResult({ submittedBy: MEMBER_ID }), { ...reviewer, allowSelfApproval: false })).toBe(
      false,
    );
    expect(canReviewResult(makeResult({ submittedBy: MEMBER_ID }), { ...reviewer, allowSelfApproval: true })).toBe(
      true,
    );
  });
});

describe('validators', () => {
  it('validates summary after trim', () => {
    expect(validateSummary('   ').ok).toBe(false);
    expect(validateSummary('a'.repeat(4001)).ok).toBe(false);
    expect(validateSummary(' Đã xong ').ok).toBe(true);
  });

  it('requires http(s) URLs with a real domain for links', () => {
    expect(validateResultUrl('').ok).toBe(false);
    expect(validateResultUrl('ftp://host.com/a').ok).toBe(false);
    expect(validateResultUrl('http://localhost/x').ok).toBe(false);
    expect(validateResultUrl(' https://github.com/org/repo ').ok).toBe(true);
    expect(validateLinks(['https://a.com', 'bad']).ok).toBe(false);
    expect(validateLinks(Array.from({ length: 11 }, (_, i) => `https://ex.com/${i}`)).ok).toBe(false);
  });

  it('requires a reason when requesting changes', () => {
    expect(validateReviewReason('CHANGES_REQUESTED', '  ').ok).toBe(false);
    expect(validateReviewReason('CHANGES_REQUESTED', 'Thiếu test')).toEqual({ ok: true });
    expect(validateReviewReason('APPROVED', '').ok).toBe(true);
  });
});

describe('id helpers & guards', () => {
  it('detects Mongo ObjectIds and resolves backend task ids', () => {
    expect(isMongoObjectId('665f00000000000000abc123')).toBe(true);
    expect(isMongoObjectId('iss-12')).toBe(false);
    expect(resolveBackendTaskId({ id: 'iss-1', backendTaskId: '665f00000000000000aaaa01' })).toBe(
      '665f00000000000000aaaa01',
    );
    expect(resolveBackendTaskId({ id: '665f00000000000000bbbb99' })).toBe('665f00000000000000bbbb99');
    expect(resolveBackendTaskId({ id: 'local-1' })).toBe('');
  });

  it('type guards reject malformed payloads', () => {
    expect(isTaskResultStatus('PENDING')).toBe(true);
    expect(isTaskResultStatus('DONE')).toBe(false);
    expect(isEvidencePolicyMode('BEFORE_APPROVAL')).toBe(true);
    expect(isTaskResult(makeResult())).toBe(true);
    expect(isTaskResult({ id: 'x', summary: 't', status: 'BAD' })).toBe(false);
    expect(isTaskResult(null)).toBe(false);
  });
});
