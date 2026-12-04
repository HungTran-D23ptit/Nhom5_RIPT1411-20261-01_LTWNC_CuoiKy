import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'utils/axios';
import {
  compactParams,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  openNotification,
} from './api';

vi.mock('utils/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
const mocked = {
  get: vi.mocked(axios.get),
  post: vi.mocked(axios.post),
  patch: vi.mocked(axios.patch),
};

describe('notifications api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists notifications with compacted query params', async () => {
    mocked.get.mockResolvedValue({ data: { items: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } } });
    await listNotifications({ page: 1, limit: 20, projectId: '', unread: true });
    expect(mocked.get).toHaveBeenCalledWith(
      '/api/notifications',
      expect.objectContaining({ params: { page: 1, limit: 20, unread: true } }),
    );
    expect(compactParams({ a: '', b: false, c: true })).toEqual({ b: false, c: true });
  });

  it('unwraps the service envelope before reading pagination', async () => {
    const page = { items: [{ id: 'n1' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } };
    mocked.get.mockResolvedValue({
      data: { status: 200, success: true, message: 'Thành công', data: page },
    });
    await expect(listNotifications({ page: 1, limit: 20 })).resolves.toEqual(page);
  });

  it('reads unread count, marks one/all, and opens a notification', async () => {
    mocked.get.mockResolvedValue({ data: { unread: 3, projectId: null } });
    await expect(getUnreadCount()).resolves.toEqual({ unread: 3, projectId: null });
    expect(mocked.get).toHaveBeenCalledWith(
      '/api/notifications/unread-count',
      expect.objectContaining({ skipToast: true }),
    );

    mocked.patch.mockResolvedValueOnce({ data: { id: 'n1', isRead: true } });
    await markNotificationRead('n1');
    expect(mocked.patch).toHaveBeenCalledWith('/api/notifications/n1/read', undefined, { skipToast: true });

    mocked.patch.mockResolvedValueOnce({ data: { updated: 2 } });
    await markAllNotificationsRead({ projectId: 'p1' });
    expect(mocked.patch).toHaveBeenCalledWith(
      '/api/notifications/read-all',
      undefined,
      expect.objectContaining({ params: { projectId: 'p1' } }),
    );

    mocked.post.mockResolvedValue({ data: { notification: { id: 'n1' }, role: 'MEMBER', object: { id: 't1' } } });
    await openNotification('n 1');
    expect(mocked.post).toHaveBeenCalledWith(
      '/api/notifications/n%201/open',
      undefined,
      expect.objectContaining({ skipToast: true }),
    );
  });
});
