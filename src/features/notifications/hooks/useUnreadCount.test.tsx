import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import { useUnreadCount } from './useUnreadCount';

vi.mock('../api', () => ({
  getUnreadCount: vi.fn(),
}));

const mockedApi = vi.mocked(api);

describe('useUnreadCount', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads unread count and polls again after ~30s', async () => {
    mockedApi.getUnreadCount
      .mockResolvedValueOnce({ unread: 2, projectId: null })
      .mockResolvedValueOnce({ unread: 5, projectId: null });

    const { result } = renderHook(() => useUnreadCount({ pollMs: 30_000 }));

    await waitFor(() => expect(result.current.unread).toBe(2));
    expect(mockedApi.getUnreadCount).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    await waitFor(() => expect(result.current.unread).toBe(5));
    expect(mockedApi.getUnreadCount.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
