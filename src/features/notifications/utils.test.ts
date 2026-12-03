import { describe, expect, it } from 'vitest';
import { businessLabel, deepLinkForTarget, iconKindForType, typeLabel } from './utils';

describe('notification utils', () => {
  it('maps types to Vietnamese labels and icon kinds', () => {
    expect(typeLabel('EVIDENCE_REVIEWED')).toBe('Duyệt minh chứng');
    expect(typeLabel('TASK_RESULT_REVIEWED')).toBe('Duyệt kết quả');
    expect(iconKindForType('TASK_UNBLOCKED')).toBe('unlock');
    expect(iconKindForType('TASK_ASSIGNED')).toBe('assign');
    expect(iconKindForType('TASK_DUE_SOON')).toBe('deadline');
    expect(iconKindForType('UNKNOWN')).toBe('generic');
    expect(businessLabel('TASK_ASSIGNED')).toBe('Giao việc');
    expect(businessLabel('TASK_COMMENT_ADDED')).toBe('Bình luận');
    expect(businessLabel('TASK_DUE_SOON')).toBe('Nhắc hạn');
    expect(businessLabel('EVIDENCE_REVIEWED')).toBe('Duyệt');
    expect(businessLabel('TASK_RESULT_REVIEWED')).toBe('Duyệt');
    expect(businessLabel('TASK_UNBLOCKED')).toBe('Gỡ chặn');
  });

  it('builds deep links per target type', () => {
    expect(deepLinkForTarget('p1', { type: 'EVIDENCE', id: 'e1', taskId: 't1' })).toBe(
      '/projects/p1/evidence?evidence=e1',
    );
    expect(deepLinkForTarget('p1', { type: 'DOCUMENT', id: 'd1', taskId: null })).toBe(
      '/projects/p1/documents?document=d1',
    );
    expect(deepLinkForTarget('p1', { type: 'TASK', id: 't1', taskId: 't1' })).toBe('/projects/kanban?task=t1');
    expect(deepLinkForTarget('p1', { type: 'TASK_RESULT', id: 'r1', taskId: 't9' })).toBe(
      '/projects/kanban?task=t9',
    );
  });
});
