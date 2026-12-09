import { describe, expect, it } from 'vitest';
import { OWNER_ID, makeEvidence } from 'src/test/evidenceFixtures';
import { buildTimeline } from './HistoryTimeline';
import { buildRevisionBody } from './RevisionForm';
import { emptySource } from './SourceInput';

describe('buildRevisionBody', () => {
  const evidence = { title: 'Cũ', description: null };

  it('returns only changed fields for edits and null when nothing changed', () => {
    expect(buildRevisionBody('edit', evidence, { title: 'Cũ', description: '', source: emptySource('LINK') })).toBeNull();
    expect(buildRevisionBody('edit', evidence, { title: ' Mới ', description: '', source: emptySource('LINK') })).toEqual({
      title: 'Mới',
    });
  });

  it('requires a new file or URL for replacements', () => {
    expect(buildRevisionBody('replace', evidence, { title: 'Mới', description: 'lý do', source: emptySource('LINK') })).toBeNull();
    expect(
      buildRevisionBody('replace', evidence, {
        title: 'Cũ',
        description: 'lý do',
        source: { kind: 'LINK', file: null, url: 'https://a.com/x' },
      }),
    ).toEqual({ description: 'lý do', url: 'https://a.com/x' });
  });
});

describe('buildTimeline', () => {
  it('lists creation, revisions and review newest first', () => {
    const evidence = makeEvidence({
      version: 2,
      title: 'Bản 2',
      status: 'APPROVED',
      history: [
        { version: 1, title: 'Bản 1', type: 'LINK', url: 'https://a.com/1', changedBy: 'm', changedAt: '2026-11-21T00:00:00.000Z' },
      ],
      reviewedAt: '2026-11-22T00:00:00.000Z',
      reviewedBy: OWNER_ID,
      reviewComment: 'OK',
    });
    const entries = buildTimeline(evidence);
    expect(entries.map((e) => e.key)).toEqual(['review', 'v1', 'created']);
    expect(entries[2]?.title).toContain('v1 “Bản 1”');
    expect(entries[1]?.title).toContain('v2 — “Bản 2”');
    expect(entries[0]?.detail).toBe('OK');
    expect(entries[0]?.title).toBe('Chủ dự án: Đã xác nhận');
  });

  it('labels the review by its decision, not by the current status', () => {
    const replaced = buildTimeline(
      makeEvidence({ status: 'REPLACED', replacedBy: 'b00000000000000000000002', reviewedAt: '2026-11-22T00:00:00.000Z' }),
    );
    expect(replaced.find((e) => e.key === 'review')?.title).toBe('Chủ dự án: Đã xác nhận');
    const withdrawn = buildTimeline(makeEvidence({ status: 'WITHDRAWN', reviewedAt: '2026-11-22T00:00:00.000Z' }));
    expect(withdrawn.find((e) => e.key === 'review')?.title).toBe('Chủ dự án: Yêu cầu bổ sung');
  });

  it('adds a closing entry for withdrawn evidence', () => {
    const entries = buildTimeline(makeEvidence({ status: 'WITHDRAWN', updatedAt: '2026-11-25T00:00:00.000Z' }));
    expect(entries[0]?.title).toBe('Người nộp đã rút minh chứng');
  });
});
