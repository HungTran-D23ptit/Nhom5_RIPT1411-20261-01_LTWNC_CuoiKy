import { describe, expect, it } from 'vitest';
import { isActivity } from './types';
import {
  INITIAL_FILTERS,
  actionChipStyle,
  actionLabel,
  actorDisplay,
  countActiveFilters,
  filtersReducer,
  toActivityQuery,
} from './utils';

describe('activity utils', () => {
  it('maps known actions to Vietnamese labels and falls back for unknowns', () => {
    expect(actionLabel('EVIDENCE_REVIEWED')).toBe('Duyệt minh chứng');
    expect(actionLabel('TASK_UNBLOCKED')).toBe('Mở khóa task');
    expect(actionLabel('CUSTOM_EVENT')).toBe('custom event');
    expect(actionChipStyle('EVIDENCE_REVIEWED').backgroundColor).not.toBe(
      actionChipStyle('TASK_CREATED').backgroundColor,
    );
    expect(actionChipStyle('EVIDENCE_REVIEWED')).toEqual(actionChipStyle('EVIDENCE_REVIEWED'));
  });

  it('prefers actorName then short actorId', () => {
    expect(actorDisplay({ actorName: 'An', actorId: 'abcdef123456' })).toBe('An');
    expect(actorDisplay({ actorName: null, actorId: 'abcdef123456' })).toBe('#123456');
  });

  it('reducer sets and resets while keeping identity on no-op', () => {
    const withAction = filtersReducer(INITIAL_FILTERS, { type: 'set', field: 'action', value: 'TASK_CREATED' });
    expect(withAction.action).toBe('TASK_CREATED');
    expect(filtersReducer(withAction, { type: 'set', field: 'action', value: 'TASK_CREATED' })).toBe(withAction);
    expect(countActiveFilters(withAction)).toBe(1);
    expect(filtersReducer(withAction, { type: 'reset' })).toEqual(INITIAL_FILTERS);
  });

  it('maps UI state to BE query and drops an invalid date range', () => {
    const query = toActivityQuery({
      ...INITIAL_FILTERS,
      actorId: 'u1',
      action: 'EVIDENCE_REVIEWED',
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(query.actorId).toBe('u1');
    expect(query.action).toBe('EVIDENCE_REVIEWED');
    expect(query.from).toMatch(/2026-10-31|2026-11-01/);
    expect(query.to).toMatch(/2026-11-30|2026-12-01/);

    const invalid = toActivityQuery({ ...INITIAL_FILTERS, from: '2026-12-01', to: '2026-11-01' });
    expect(invalid).not.toHaveProperty('from');
    expect(invalid).not.toHaveProperty('to');
  });

  it('narrows activity payloads', () => {
    expect(
      isActivity({
        id: '1',
        eventId: 'e1',
        projectId: 'p1',
        actorId: 'u1',
        action: 'TASK_CREATED',
        entityType: 'TASK',
        summary: 'Created',
        occurredAt: '2026-11-01T00:00:00.000Z',
      }),
    ).toBe(true);
    expect(isActivity({ id: 1 })).toBe(false);
  });
});
