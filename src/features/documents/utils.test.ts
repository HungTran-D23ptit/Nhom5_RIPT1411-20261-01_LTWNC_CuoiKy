import { describe, expect, it } from 'vitest';
import { MEMBER_ID, OWNER_ID } from 'src/test/evidenceFixtures';
import type { ProjectDocument } from './types';
import { isProjectDocument } from './types';
import {
  INITIAL_FILTERS,
  activeEvidenceLockMessage,
  canPerform,
  countActiveFilters,
  documentCode,
  filtersReducer,
  formatBytes,
  hasActiveEvidenceRefs,
  lockReason,
  parseTagsInput,
  toDocumentQuery,
  validateDocumentFile,
  validateTags,
  validateTitle,
} from './utils';

const owner = { role: 'OWNER' as const, userId: OWNER_ID };
const member = { role: 'MEMBER' as const, userId: MEMBER_ID };
const viewer = { role: 'VIEWER' as const, userId: 'viewer-1' };

function makeDocument(overrides: Partial<ProjectDocument> = {}): ProjectDocument {
  return {
    id: '665f00000000000000doc123',
    projectId: 'proj-1',
    title: 'Thiết kế UI',
    description: '',
    tags: ['design'],
    originalName: 'ui.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 2048,
    uploadedBy: MEMBER_ID,
    version: 1,
    history: [],
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
    ...overrides,
  };
}

describe('canPerform / lockReason', () => {
  it('lets owners manage any document and members only their own', () => {
    const own = makeDocument();
    const other = makeDocument({ uploadedBy: OWNER_ID });
    expect(canPerform('edit', own, member)).toBe(true);
    expect(canPerform('delete', own, member)).toBe(true);
    expect(canPerform('edit', other, member)).toBe(false);
    expect(canPerform('delete', other, owner)).toBe(true);
    expect(lockReason('edit', other, member)).toBe('Chỉ Chủ dự án hoặc người tải lên mới thao tác được');
  });

  it('allows upload and use-as-evidence for writers only', () => {
    expect(canPerform('upload', null, member)).toBe(true);
    expect(canPerform('useAsEvidence', makeDocument(), owner)).toBe(true);
    expect(canPerform('upload', null, viewer)).toBe(false);
    expect(lockReason('upload', null, viewer)).toBe('Người xem chỉ có quyền đọc');
  });

  it('lets any member download', () => {
    expect(canPerform('download', makeDocument(), viewer)).toBe(true);
  });
});

describe('active evidence lock', () => {
  it('detects SUBMITTED / NEEDS_SUPPLEMENT / APPROVED references', () => {
    expect(hasActiveEvidenceRefs([{ status: 'WITHDRAWN' }])).toBe(false);
    expect(hasActiveEvidenceRefs([{ status: 'SUBMITTED' }, { status: 'REPLACED' }])).toBe(true);
    expect(hasActiveEvidenceRefs([{ status: 'APPROVED' }])).toBe(true);
    expect(activeEvidenceLockMessage(2)).toContain('2 minh chứng');
  });
});

describe('validators', () => {
  it('validates file extension, size and emptiness', () => {
    expect(validateDocumentFile(null).ok).toBe(false);
    expect(validateDocumentFile(new File(['x'], 'a.exe', { type: 'application/x-msdownload' })).ok).toBe(false);
    expect(validateDocumentFile(new File([], 'a.pdf', { type: 'application/pdf' })).ok).toBe(false);
    const big = new File(['x'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(big, 'size', { value: 10 * 1024 * 1024 + 1 });
    expect(validateDocumentFile(big)).toEqual({ ok: false, message: 'Tệp vượt quá 10 MB' });
    expect(validateDocumentFile(new File(['%PDF'], 'ok.pdf', { type: 'application/pdf' })).ok).toBe(true);
    expect(validateDocumentFile(new File(['zip'], 'pack.zip', { type: '' })).ok).toBe(true);
  });

  it('validates title and tags', () => {
    expect(validateTitle('   ').ok).toBe(false);
    expect(validateTitle('a'.repeat(161)).ok).toBe(false);
    expect(validateTitle(' Báo cáo ').ok).toBe(true);
    expect(parseTagsInput(' a, a, b , ')).toEqual(['a', 'b']);
    expect(validateTags(Array.from({ length: 11 }, (_, i) => `t${i}`)).ok).toBe(false);
    expect(validateTags(['ok']).ok).toBe(true);
  });
});

describe('filters', () => {
  it('reducer sets, toggles and resets while keeping identity on no-op', () => {
    const withMime = filtersReducer(INITIAL_FILTERS, {
      type: 'set',
      field: 'mimeType',
      value: 'application/pdf',
    });
    expect(withMime.mimeType).toBe('application/pdf');
    expect(filtersReducer(withMime, { type: 'set', field: 'mimeType', value: 'application/pdf' })).toBe(withMime);
    const mine = filtersReducer(withMime, { type: 'toggleMine' });
    expect(countActiveFilters(mine)).toBe(2);
    expect(filtersReducer(mine, { type: 'reset' })).toEqual(INITIAL_FILTERS);
  });

  it('maps UI state to BE query and drops an invalid date range', () => {
    const query = toDocumentQuery(
      {
        ...INITIAL_FILTERS,
        q: ' báo cáo ',
        mimeType: 'application/pdf',
        mine: true,
        uploadedFrom: '2026-11-01',
        uploadedTo: '2026-11-30',
        sortBy: 'title',
        order: 'asc',
      },
      MEMBER_ID,
    );
    expect(query).toMatchObject({
      q: 'báo cáo',
      mimeType: 'application/pdf',
      uploadedBy: MEMBER_ID,
      sortBy: 'title',
      order: 'asc',
    });
    expect(new Date(query.uploadedFrom ?? '').getTime()).toBeLessThan(new Date(query.uploadedTo ?? '').getTime());

    const inverted = toDocumentQuery(
      { ...INITIAL_FILTERS, uploadedFrom: '2026-12-02', uploadedTo: '2026-11-01' },
      null,
    );
    expect(inverted).toEqual({ sortBy: 'createdAt', order: 'desc' });
  });
});

describe('formatting & guards', () => {
  it('formats codes and sizes', () => {
    expect(documentCode('665f00000000000000doc123')).toBe('DOC-DOC123');
    expect(formatBytes(0)).toBe('—');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
  });

  it('type guard rejects malformed payloads', () => {
    expect(isProjectDocument(makeDocument())).toBe(true);
    expect(isProjectDocument({ id: 'x', title: 't' })).toBe(false);
    expect(isProjectDocument(null)).toBe(false);
  });
});
