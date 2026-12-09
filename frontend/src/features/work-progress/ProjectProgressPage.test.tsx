import { act, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectProgressPage from './ProjectProgressPage';

const { request, reloadTaskAccess, projectContext } = vi.hoisted(() => ({
  request: vi.fn(),
  reloadTaskAccess: vi.fn(),
  projectContext: vi.fn(),
}));

vi.mock('utils/axios', () => ({ default: { get: request } }));
vi.mock('app/pages/projects/context/ProjectContext', () => ({ useProject: projectContext }));
vi.mock('app/contexts/auth/context', () => ({ useAuthContext: () => ({ logout: vi.fn() }) }));

const person = {
  userId: 'user', totalTasks: 0, todo: 0, inProgress: 0, review: 0, done: 0,
  openTasks: 0, overdueTasks: 0, completionRate: 0,
};
const initialProject = {
  activeProjectId: 'project', currentUser: { id: 'user' }, role: 'OWNER', accessStatus: 'ready',
  taskDataRevision: 0, reloadTaskAccess, members: [{ id: 'user', name: 'An' }], membersStatus: 'ready',
};
const generatedAt = '2025-01-01T07:00:00.000Z';
const personal = { projectId: 'project', generatedAt, member: person };
const team = {
  projectId: 'project', generatedAt, unassignedTaskCount: 3,
  members: [
    { ...person, role: 'OWNER' },
    { ...person, userId: 'member-2', role: 'MEMBER', totalTasks: 2, openTasks: 2, todo: 2 },
  ],
};
const response = (data: unknown) => ({ data: { success: true, data } });
const page = () => <MemoryRouter><ProjectProgressPage /></MemoryRouter>;

describe('ProjectProgressPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    projectContext.mockReturnValue(initialProject);
  });

  it('requests the Owner endpoint and distinguishes no assigned tasks from 0% complete', async () => {
    request.mockResolvedValue(response(team));
    render(page());
    const table = await screen.findByRole('table', { name: 'Tiến độ theo thành viên' });

    expect(request).toHaveBeenCalledExactlyOnceWith('/api/work/projects/project/progress', {
      skipToast: true, signal: expect.any(AbortSignal),
    });
    expect(within(within(table).getByRole('row', { name: /An/ })).getByText('—')).toBeVisible();
    expect(within(within(table).getByRole('row', { name: /member-2/ })).getByText('0%')).toBeVisible();
    expect(screen.getByText(/Công việc chưa giao/)).toHaveTextContent('3');
  });

  it('waits for membership and requests only the personal endpoint for a Member', async () => {
    projectContext.mockReturnValue({ ...initialProject, role: undefined, accessStatus: 'loading' });
    request.mockResolvedValue(response(personal));
    const { rerender } = render(page());
    expect(request).not.toHaveBeenCalled();

    projectContext.mockReturnValue({ ...initialProject, role: 'MEMBER' });
    rerender(page());
    expect(await screen.findByRole('heading', { name: 'Tiến độ của tôi' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Xem việc của tôi' })).toHaveAttribute('href', '/projects/project/my-issues');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledExactlyOnceWith('/api/work/projects/project/progress/me', {
      skipToast: true, signal: expect.any(AbortSignal),
    });
  });

  it('allows the Viewer to navigate to the shared list without requesting progress', () => {
    projectContext.mockReturnValue({ ...initialProject, role: 'VIEWER' });
    render(page());
    expect(screen.getByText('Bạn không có quyền xem tiến độ')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Danh sách công việc' })).toHaveAttribute('href', '/projects/list');
    expect(request).not.toHaveBeenCalled();
  });

  it('removes the team table on 403 and switches to personal data after permission is refreshed', async () => {
    request.mockResolvedValueOnce(response(team)).mockRejectedValueOnce({ statusCode: 403 }).mockResolvedValueOnce(response(personal));
    const { rerender } = render(page());
    expect(await screen.findByRole('table')).toBeVisible();

    projectContext.mockReturnValue({ ...initialProject, taskDataRevision: 1 });
    rerender(page());
    await waitFor(() => expect(reloadTaskAccess).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    projectContext.mockReturnValue({ ...initialProject, role: 'MEMBER', taskDataRevision: 1 });
    rerender(page());
    expect(await screen.findByRole('heading', { name: 'Tiến độ của tôi' })).toBeVisible();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('aborts and ignores results from the previous project', async () => {
    let finishPrevious: (value: ReturnType<typeof response>) => void = () => {};
    request.mockImplementationOnce(() => new Promise((resolve) => { finishPrevious = resolve; }));
    request.mockResolvedValueOnce(response({ ...personal, projectId: 'new-project' }));
    const { rerender } = render(page());
    const previousSignal: AbortSignal = request.mock.calls[0]?.[1].signal;

    projectContext.mockReturnValue({ ...initialProject, activeProjectId: 'new-project', role: 'MEMBER' });
    rerender(page());
    expect(await screen.findByRole('heading', { name: 'Tiến độ của tôi' })).toBeVisible();
    expect(previousSignal.aborted).toBe(true);

    await act(async () => { finishPrevious(response(team)); });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tiến độ của tôi' })).toBeVisible();
  });
});
