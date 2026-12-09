import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router';
import * as projectsApi from 'src/features/shared/api/projects';
import { clearProjectRoleCache } from 'src/features/shared/hooks/useProjectRole';
import { MEMBER_ID, PROJECT_ID, makeEvidence, page } from 'src/test/evidenceFixtures';
import * as api from '../api';
import EvidencePage from './EvidencePage';

vi.mock('../api', () => ({
  listEvidence: vi.fn(),
  listTaskOptions: vi.fn(() => Promise.resolve([])),
  listRequirementOptions: vi.fn(() => Promise.resolve([])),
  getEvidence: vi.fn(),
}));
vi.mock('src/features/shared/api/projects', () => ({
  fetchMyProjects: vi.fn(),
  resolveProjectRole: vi.fn(),
}));
vi.mock('src/features/shared/api/users', () => ({
  fetchUserDirectory: vi.fn(() => Promise.resolve(new Map([['other', 'Nguyễn Văn B']]))),
}));
vi.mock('app/contexts/auth/context', () => ({
  useAuthContext: () => ({
    user: { id: MEMBER_ID, name: 'Thành viên PTIT', email: 'member@ptit.edu.vn' },
  }),
}));
const mockedApi = vi.mocked(api);
const mockedProjects = vi.mocked(projectsApi);

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/projects/${PROJECT_ID}/evidence`]}>
      <Routes>
        <Route path="/projects/:projectId/evidence" element={<EvidencePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('EvidencePage', () => {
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
    expect(mockedApi.listEvidence).not.toHaveBeenCalled();
  });

  it('lists evidence, sends server filters and searches on the client', async () => {
    const user = userEvent.setup();
    mockedProjects.resolveProjectRole.mockResolvedValue({ role: 'MEMBER', source: 'probe' });
    mockedApi.listEvidence.mockResolvedValue(
      page([
        makeEvidence({ id: 'a00000000000000000000001', title: 'Biên bản họp' }),
        makeEvidence({ id: 'a00000000000000000000002', title: 'Ảnh chụp màn hình', status: 'APPROVED', createdBy: 'other' }),
      ]),
    );
    renderPage();

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Biên bản họp')).toBeInTheDocument();
    expect(within(table).getByText('Ảnh chụp màn hình')).toBeInTheDocument();
    expect(screen.getByText('Thành viên')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nộp minh chứng/ })).toBeEnabled();

    await user.click(screen.getByLabelText('Trạng thái'));
    await user.click(screen.getByRole('option', { name: 'Đã xác nhận' }));
    await waitFor(() =>
      expect(mockedApi.listEvidence).toHaveBeenLastCalledWith(
        PROJECT_ID,
        { status: 'APPROVED', page: 1, limit: 20 },
        expect.any(AbortSignal),
      ),
    );

    await user.type(screen.getByPlaceholderText(/Tìm theo tên/), 'bien ban');
    await waitFor(() => expect(within(screen.getByRole('table')).queryByText('Ảnh chụp màn hình')).not.toBeInTheDocument());
    expect(within(screen.getByRole('table')).getByText('Biên bản họp')).toBeInTheDocument();
    expect(mockedApi.listEvidence).toHaveBeenLastCalledWith(PROJECT_ID, expect.objectContaining({ limit: 100 }), expect.any(AbortSignal));
  });

  it('hides submission for viewers', async () => {
    mockedProjects.resolveProjectRole.mockResolvedValue({ role: 'VIEWER', source: 'probe' });
    mockedApi.listEvidence.mockResolvedValue(page([]));
    renderPage();
    expect(await screen.findByText('Chưa có minh chứng nào khớp bộ lọc.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nộp minh chứng/ })).not.toBeInTheDocument();
  });
});
