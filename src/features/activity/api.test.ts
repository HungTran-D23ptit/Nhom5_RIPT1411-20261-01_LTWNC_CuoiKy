import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'utils/axios';
import { compactParams, getActivity, listActivities } from './api';

vi.mock('utils/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
const mocked = { get: vi.mocked(axios.get) };

describe('activity api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('drops empty filters so the BE validation pipe never sees blank enums', async () => {
    mocked.get.mockResolvedValue({ data: { items: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } } });
    await listActivities('p 1', { page: 1, limit: 20, action: undefined, actorId: '' } as never);
    expect(mocked.get).toHaveBeenCalledWith(
      '/api/activities/projects/p%201',
      expect.objectContaining({ params: { page: 1, limit: 20 } }),
    );
    expect(compactParams({ a: '', b: null, c: 0, d: 'x' })).toEqual({ c: 0, d: 'x' });
  });

  it('fetches a single activity by id', async () => {
    mocked.get.mockResolvedValue({ data: { id: 'a1', action: 'TASK_CREATED' } });
    await getActivity('proj', 'act-1');
    expect(mocked.get).toHaveBeenCalledWith(
      '/api/activities/projects/proj/act-1',
      expect.objectContaining({ skipToast: true }),
    );
  });
});
