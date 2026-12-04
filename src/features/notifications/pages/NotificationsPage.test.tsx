import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import * as api from '../api';
import type { Notification } from '../types';
import NotificationsPage from './NotificationsPage';

const navigate = vi.fn();
vi.mock('react-router', async () => {
  const actual = await vi.importActual<typeof import('react-router')>('react-router');
  return { ...actual, useNavigate: () => navigate };
});
vi.mock('../api', () => ({
  listNotifications: vi.fn(),
  getUnreadCount: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  openNotification: vi.fn(),
}));

const mockedApi = vi.mocked(api);

function makeNotification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'n1',
    recipientId: 'u1',
    projectId: 'p1',
    type: 'EVIDENCE_REVIEWED',
    title: 'Minh chứng đã được duyệt',
    body: 'Biên bản họp được phê duyệt',
    actorId: 'owner',
    target: { type: 'EVIDENCE', id: 'e1', taskId: 't1' },
    readAt: null,
    isRead: false,
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <NotificationsPage />
    </MemoryRouter>,
  );
}

describe('NotificationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedApi.getUnreadCount.mockResolvedValue({ unread: 1, projectId: null });
    mockedApi.listNotifications.mockResolvedValue({
      items: [makeNotification()],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
  });

  it('lists notifications and marks all as read', async () => {
    const user = userEvent.setup();
    mockedApi.markAllNotificationsRead.mockResolvedValue({ updated: 1 });
    renderPage();

    expect(await screen.findByText('Minh chứng đã được duyệt')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Đánh dấu tất cả đã đọc/ }));
    await waitFor(() => expect(mockedApi.markAllNotificationsRead).toHaveBeenCalled());
  });

  it('opens a notification and navigates to the deep link', async () => {
    const user = userEvent.setup();
    mockedApi.openNotification.mockResolvedValue({
      notification: makeNotification({ isRead: true, readAt: '2026-11-01T10:01:00.000Z' }),
      role: 'MEMBER',
      object: { type: 'EVIDENCE', id: 'e1', projectId: 'p1', title: 'Biên bản', taskId: 't1' },
    });
    renderPage();
    await screen.findByText('Minh chứng đã được duyệt');
    await user.click(screen.getByRole('button', { name: 'Mở' }));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith('/projects/p1/evidence?evidence=e1'),
    );
  });

  it('shows and clears 410 gone errors without navigating', async () => {
    const user = userEvent.setup();
    mockedApi.openNotification.mockRejectedValue({
      statusCode: 410,
      message: 'The object referenced by this notification no longer exists',
    });
    renderPage();
    await screen.findByText('Minh chứng đã được duyệt');
    await user.click(screen.getByRole('button', { name: 'Mở' }));
    expect(await screen.findByText(/Đối tượng liên quan đã bị xóa/)).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Đóng' }));
    await waitFor(() => expect(screen.queryByText(/Đối tượng liên quan đã bị xóa/)).not.toBeInTheDocument());
  });
});
