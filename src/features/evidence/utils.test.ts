import { describe, expect, it } from 'vitest';
import { MEMBER_ID, OWNER_ID, makeEvidence } from 'src/test/evidenceFixtures';
import { isEvidence, isEvidenceStatus } from './types';
import {
  INITIAL_FILTERS,
  canPerform,
  countActiveFilters,
  evidenceCode,
  filtersReducer,
  formatBytes,
  lockReason,
  matchesSearch,
  toEvidenceQuery,
  validateEvidenceFile,
  validateEvidenceUrl,
  validateTitle,
} from './utils';

const owner = { role: 'OWNER' as const, userId: OWNER_ID };
const member = { role: 'MEMBER' as const, userId: MEMBER_ID };
const viewer = { role: 'VIEWER' as const, userId: 'viewer-1' };

describe('canPerform / lockReason', () => {
  it('lets only the creator edit or withdraw while SUBMITTED or NEEDS_SUPPLEMENT', () => {
    const submitted = makeEvidence({ status: 'SUBMITTED' });
    const needs = makeEvidence({ status: 'NEEDS_SUPPLEMENT' });
    const approved = makeEvidence({ status: 'APPROVED' });
    expect(canPerform('edit', submitted, member)).toBe(true);
    expect(canPerform('withdraw', needs, member)).toBe(true);
    expect(canPerform('edit', approved, member)).toBe(false);
    expect(canPerform('edit', submitted, owner)).toBe(false);
    expect(lockReason('edit', submitted, owner)).toBe('Chỉ người nộp mới thao tác được');
  });

  it('allows replacement only for the creator of APPROVED evidence', () => {
    expect(canPerform('replace', makeEvidence({ status: 'APPROVED' }), member)).toBe(true);
    expect(canPerform('replace', makeEvidence({ status: 'SUBMITTED' }), member)).toBe(false);
    expect(lockReason('replace', makeEvidence({ status: 'SUBMITTED' }), member)).toBe(
      'Chỉ thay thế được minh chứng đã xác nhận',
    );
  });

  it('allows review only for the Owner on SUBMITTED evidence', () => {
    expect(canPerform('review', makeEvidence(), owner)).toBe(true);
    expect(canPerform('review', makeEvidence(), member)).toBe(false);
    expect(canPerform('review', makeEvidence({ status: 'APPROVED' }), owner)).toBe(false);
    expect(lockReason('review', makeEvidence(), member)).toBe('Chỉ Chủ dự án được xác nhận minh chứng');
  });

  it('keeps viewers read-only but lets them download files', () => {
    const file = makeEvidence({ type: 'FILE', createdBy: 'viewer-1' });
    expect(canPerform('edit', file, viewer)).toBe(false);
    expect(canPerform('download', file, viewer)).toBe(true);
    expect(lockReason('edit', file, viewer)).toBe('Người xem chỉ có quyền đọc');
  });
});

describe('validators', () => {
  it('validates file type, size and emptiness like the BE controller', () => {
    expect(validateEvidenceFile(null).ok).toBe(false);
    expect(validateEvidenceFile(new File(['x'], 'a.exe', { type: 'application/x-msdownload' })).ok).toBe(false);
    expect(validateEvidenceFile(new File([], 'a.pdf', { type: 'application/pdf' })).ok).toBe(false);
    const big = new File(['x'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(big, 'size', { value: 10 * 1024 * 1024 + 1 });
    expect(validateEvidenceFile(big)).toEqual({ ok: false, message: 'Tệp vượt quá 10 MB' });
    expect(validateEvidenceFile(new File(['%PDF'], 'ok.pdf', { type: 'application/pdf' })).ok).toBe(true);
  });

  it('requires http(s) URLs with a real domain', () => {
    expect(validateEvidenceUrl('').ok).toBe(false);
    expect(validateEvidenceUrl('ftp://host.com/a').ok).toBe(false);
    expect(validateEvidenceUrl('http://localhost/x').ok).toBe(false);
    expect(validateEvidenceUrl('not a url').ok).toBe(false);
    expect(validateEvidenceUrl(' https://drive.google.com/file/1 ').ok).toBe(true);
  });

  it('validates title length after trimming', () => {
    expect(validateTitle('   ').ok).toBe(false);
    expect(validateTitle('a'.repeat(161)).ok).toBe(false);
    expect(validateTitle(' Báo cáo ').ok).toBe(true);
  });
});

describe('filters', () => {
  it('reducer sets, toggles and resets while keeping identity on no-op', () => {
    const withStatus = filtersReducer(INITIAL_FILTERS, { type: 'set', field: 'status', value: 'APPROVED' });
    expect(withStatus.status).toBe('APPROVED');
    expect(filtersReducer(withStatus, { type: 'set', field: 'status', value: 'APPROVED' })).toBe(withStatus);
    const mine = filtersReducer(withStatus, { type: 'toggleMine' });
    expect(countActiveFilters(mine)).toBe(2);
    expect(filtersReducer(mine, { type: 'reset' })).toEqual(INITIAL_FILTERS);
  });

  it('maps UI state to BE query, dropping an invalid date range and the text search', () => {
    const query = toEvidenceQuery(
      { ...INITIAL_FILTERS, search: 'abc', status: 'SUBMITTED', type: 'FILE', mine: true, createdFrom: '2026-11-01', createdTo: '2026-11-30' },
      MEMBER_ID,
    );
    expect(query).toMatchObject({ status: 'SUBMITTED', type: 'FILE', createdBy: MEMBER_ID });
    expect(query).not.toHaveProperty('search');
    expect(new Date(query.createdFrom ?? '').getTime()).toBeLessThan(new Date(query.createdTo ?? '').getTime());

    const inverted = toEvidenceQuery({ ...INITIAL_FILTERS, createdFrom: '2026-12-02', createdTo: '2026-11-01' }, null);
    expect(inverted).toEqual({});
  });

  it('searches title, description, file name and code ignoring Vietnamese accents', () => {
    const evidence = makeEvidence({ title: 'Biên bản đánh giá', originalName: 'report.pdf' });
    expect(matchesSearch(evidence, 'bien ban danh')).toBe(true);
    expect(matchesSearch(evidence, 'REPORT')).toBe(true);
    expect(matchesSearch(evidence, evidenceCode(evidence.id).toLowerCase())).toBe(true);
    expect(matchesSearch(evidence, 'khong co')).toBe(false);
    expect(matchesSearch(evidence, '   ')).toBe(true);
  });
});

describe('formatting & guards', () => {
  it('formats codes and sizes', () => {
    expect(evidenceCode('665f00000000000000abc123')).toBe('EV-ABC123');
    expect(formatBytes(0)).toBe('—');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
  });

  it('type guards reject malformed payloads', () => {
    expect(isEvidenceStatus('APPROVED')).toBe(true);
    expect(isEvidenceStatus('DONE')).toBe(false);
    expect(isEvidence(makeEvidence())).toBe(true);
    expect(isEvidence({ id: 'x', title: 't', createdBy: 'u', status: 'BAD', type: 'FILE' })).toBe(false);
    expect(isEvidence(null)).toBe(false);
  });
});
