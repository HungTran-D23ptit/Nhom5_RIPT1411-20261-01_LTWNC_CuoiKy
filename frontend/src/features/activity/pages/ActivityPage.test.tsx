import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router';
import * as projectsApi from 'src/features/shared/api/projects';
import { clearProjectRoleCache } from 'src/features/shared/hooks/useProjectRole';
import * as api from '../api';
import type { Activity } from '../types';
import ActivityPage from './ActivityPage';

vi.mock('../api', () => ({
  listActivities: vi.fn(),
  getActivity: vi.fn(),
}));
vi.mock('src/features/shared/api/projects', () => ({
  fetchMyProjects: vi.fn(),
  resolveProjectRole: vi.fn(),
}));

const mockedApi = vi.mocked(api);
const mockedProjects = vi.mocked(projectsApi);
const PROJECT_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const MEMBER_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';

function makeActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    id: 'act1',
    eventId: 'evt1',
    source: 'WORK',
    projectId: PROJECT_ID,
    actorId: MEMBER_ID,
    actorName: 'Thành viên PTIT',
    action: 'EVIDENCE_REVIEWED',
    entityType: 'EVIDENCE',
    entityId: 'ev1',
    summary: 'Reviewed evidence "Biên bản"',
    metadata: {},
    occurredAt: '2026-11-01T10:00:00.000Z',
    recordedAt: '2026-11-01T10:00:01.000Z',
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/projects/${PROJECT_ID}/activity`]}>
      <Routes>
        <Route path="/projects/:projectId/activity" element={<ActivityPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ActivityPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearProjectRoleCache();
    mockedProjects.fetchMyProjects.mockResolvedValue({ userId: MEMBER_ID, projectIds: [PROJECT_ID] });
  });

  it('blocks users who are not project members', async () => {
    mockedProjects.fetchMyProjects.mockResolvedValue({ userId: MEMBER_ID, projectIds: [] });
    mockedProjects.resolveProjectRole.mockResolvedValue({ role: null, source: 'probe' });
    renderPage();
    expect(await screen.findByText(/403/)).toBeInTheDocument();
    expect(mockedApi.listActivities).not.toHaveBeenCalled();
  });

  it('lists activities and sends server filters', async () => {
    const user = userEvent.setup();
    mockedProjects.resolveProjectRole.mockResolvedValue({ role: 'MEMBER', source: 'probe' });
    mockedApi.listActivities.mockResolvedValue({
      items: [makeActivity()],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    renderPage();

    const table = await screen.findByRole('table');
    expect(within(table).getByText(/Reviewed evidence/)).toBeInTheDocument();
    expect(within(table).getByText('Duyệt minh chứng')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Hành động'));
    await user.click(screen.getByRole('option', { name: 'Mở khóa task' }));
    await waitFor(() =>
      expect(mockedApi.listActivities).toHaveBeenCalledWith(
        PROJECT_ID,
        expect.objectContaining({ action: 'TASK_UNBLOCKED', page: 1, limit: 20 }),
        expect.any(AbortSignal),
      ),
    );
  });

  it('shows empty state when there is no activity', async () => {
    mockedProjects.resolveProjectRole.mockResolvedValue({ role: 'VIEWER', source: 'probe' });
    mockedApi.listActivities.mockResolvedValue({
      items: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    renderPage();
    expect(await screen.findByText(/Chưa có hoạt động nào khớp bộ lọc/)).toBeInTheDocument();
  });
});
