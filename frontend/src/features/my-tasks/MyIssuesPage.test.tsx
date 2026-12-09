import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import MyIssuesPage from 'app/pages/projects/MyIssuesPage';

const { project, loadGlobal, loadProject, loadLabels } = vi.hoisted(() => ({
  project: {
    currentUser: { id: 'alice' },
    activeProjectId: 'p1',
    projects: [{ _id: 'p1', name: 'Dự án A' }, { _id: 'p2', name: 'Dự án B' }],
    workspaces: [],
    myTasksRevision: 0,
    labelsStatus: 'ready', labels: [],
    refreshLabels: vi.fn(), refreshWorkspaceData: vi.fn(), reloadTaskAccess: vi.fn(),
  },
  loadGlobal: vi.fn(), loadProject: vi.fn(), loadLabels: vi.fn(),
}));
vi.mock('app/pages/projects/context/ProjectContext', () => ({ useProject: () => project }));
vi.mock('api/board.api', () => ({
  getMyTasksApi: loadGlobal, getProjectMyTasksApi: loadProject, getProjectLabelsApi: loadLabels,
}));

beforeEach(() => vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
}));
afterEach(() => vi.unstubAllGlobals());

function Location() {
  const { pathname, search } = useLocation();
  return <output aria-label="Đường dẫn hiện tại">{pathname}{search}</output>;
}

it('applies project and text filters, then opens the task in its own project', async () => {
  const row = { id: 't2', projectId: 'p2', code: 'TASK-2', title: 'Đọc báo cáo', status: 'DONE', labelIds: [], dueDate: null, isOverdue: false };
  const answer = (params: URLSearchParams, totalTasks: number) => ({ data: { success: true, data: {
    items: [row],
    meta: { page: 1, limit: Number(params.get('limit')), total: 1, totalPages: 1 },
    stats: { totalTasks, overdueTasks: 0, completionRate: 100, tasksByStatus: { todo: 0, inProgress: 0, review: 0, done: totalTasks } },
  } } });
  loadGlobal.mockImplementation(async (params) => answer(params, 3));
  loadProject.mockImplementation(async (_id, params) => answer(params, 1));
  loadLabels.mockResolvedValue({ data: [] });
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/projects/my-issues']}>
    <Routes>
      <Route path="/projects/my-issues" element={<MyIssuesPage />} />
      <Route path="/projects/:projectId/my-issues" element={<MyIssuesPage />} />
    </Routes>
    <Location />
  </MemoryRouter>);

  await screen.findByRole('link', { name: /Đọc báo cáo/ });
  await user.click(screen.getByLabelText('Lọc dự án'));
  await user.click(screen.getByRole('option', { name: /Dự án B/ }));
  await user.type(screen.getByRole('searchbox'), 'TASK');
  await waitFor(() => expect(loadProject.mock.lastCall?.[1].get('q')).toBe('TASK'));
  expect(loadProject.mock.lastCall?.[0]).toBe('p2');
  expect(screen.getByRole('heading', { name: /Chỉ số cá nhân.*Tất cả dự án/ })).toBeInTheDocument();

  await user.click(await screen.findByRole('link', { name: /Đọc báo cáo/ }));
  expect(screen.getByLabelText('Đường dẫn hiện tại')).toHaveTextContent('/projects/p2/my-issues?q=TASK&task=t2');
  expect(screen.getByRole('heading', { name: /Chỉ số cá nhân.*Dự án B/ })).toBeInTheDocument();
});
