import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router';
import * as projectsApi from 'src/features/shared/api/projects';
import { clearProjectRoleCache } from 'src/features/shared/hooks/useProjectRole';
import { MEMBER_ID, PROJECT_ID, page } from 'src/test/evidenceFixtures';
import type { ProjectDocument } from '../types';
import * as api from '../api';
import DocumentsPage from './DocumentsPage';

vi.mock('../api', () => ({
  listDocuments: vi.fn(),
  getDocument: vi.fn(),
  listDocumentEvidence: vi.fn(() => Promise.resolve([])),
}));
vi.mock('src/features/evidence/api', () => ({
  listTaskOptions: vi.fn(() => Promise.resolve([])),
  listRequirementOptions: vi.fn(() => Promise.resolve([])),
}));
vi.mock('src/features/shared/api/projects', () => ({
  fetchMyProjects: vi.fn(),
  resolveProjectRole: vi.fn(),
}));
vi.mock('src/features/shared/api/users', () => ({
  fetchUserDirectory: vi.fn(() => Promise.resolve(new Map())),
}));
vi.mock('app/contexts/auth/context', () => ({
  useAuthContext: () => ({
    user: { id: MEMBER_ID, name: 'Thành viên PTIT', email: 'member@ptit.edu.vn' },
  }),
}));

const mockedApi = vi.mocked(api);
const mockedProjects = vi.mocked(projectsApi);

function makeDocument(overrides: Partial<ProjectDocument> = {}): ProjectDocument {
  return {
    id: 'a00000000000000000000001',
    projectId: PROJECT_ID,
    title: 'Biên bản họp',
    description: '',
    tags: ['sprint'],
    originalName: 'meeting.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1024,
    uploadedBy: MEMBER_ID,
    version: 1,
    history: [],
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/projects/${PROJECT_ID}/documents`]}>
      <Routes>
        <Route path="/projects/:projectId/documents" element={<DocumentsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DocumentsPage', () => {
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
    expect(mockedApi.listDocuments).not.toHaveBeenCalled();
  });

  it('lists documents and sends server filters including search q', async () => {
    const user = userEvent.setup();
    mockedProjects.resolveProjectRole.mockResolvedValue({ role: 'MEMBER', source: 'probe' });
    mockedApi.listDocuments.mockResolvedValue(
      page([
        makeDocument(),
        makeDocument({
          id: 'a00000000000000000000002',
          title: 'Ảnh mockup',
          mimeType: 'image/png',
          originalName: 'mock.png',
        }),
      ]),
    );
    renderPage();

    const table = await screen.findByRole('table');
    expect(within(table).getByRole('columnheader', { name: 'Thẻ' })).toBeInTheDocument();
    expect(within(table).getAllByText('sprint')).toHaveLength(2);
    expect(within(table).getByText('Biên bản họp')).toBeInTheDocument();
    expect(within(table).getByText('Ảnh mockup')).toBeInTheDocument();
    expect(screen.getByText('Thành viên')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tải tài liệu lên/ })).toBeEnabled();

    await user.click(screen.getByLabelText('Loại tệp'));
    await user.click(screen.getByRole('option', { name: 'PDF' }));
    await waitFor(() =>
      expect(mockedApi.listDocuments).toHaveBeenLastCalledWith(
        PROJECT_ID,
        expect.objectContaining({ mimeType: 'application/pdf', page: 1, limit: 20 }),
        expect.any(AbortSignal),
      ),
    );

    await user.type(screen.getByPlaceholderText(/Tìm theo tiêu đề/), 'bien');
    await waitFor(() =>
      expect(mockedApi.listDocuments).toHaveBeenLastCalledWith(
        PROJECT_ID,
        expect.objectContaining({ q: 'bien' }),
        expect.any(AbortSignal),
      ),
    );
  });

  it('hides upload for viewers', async () => {
    mockedProjects.resolveProjectRole.mockResolvedValue({ role: 'VIEWER', source: 'probe' });
    mockedApi.listDocuments.mockResolvedValue(page([]));
    renderPage();
    expect(await screen.findByText('Chưa có tài liệu nào khớp bộ lọc.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tải tài liệu lên/ })).not.toBeInTheDocument();
  });
});
