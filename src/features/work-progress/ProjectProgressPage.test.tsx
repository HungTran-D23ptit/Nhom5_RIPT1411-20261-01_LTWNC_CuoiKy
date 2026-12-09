import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
vi.mock('react-apexcharts', () => ({
  default: ({ type }: { type?: string }) => <div data-testid={`apex-chart-${type ?? 'unknown'}`} />,
}));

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

  it('allows the Viewer to view team progress in read-only mode without interactive actions', async () => {
    projectContext.mockReturnValue({ ...initialProject, role: 'VIEWER' });
    request.mockResolvedValue(response(team));
    render(page());
    const table = await screen.findByRole('table', { name: 'Tiến độ theo thành viên' });

    expect(request).toHaveBeenCalledExactlyOnceWith('/api/work/projects/project/progress', {
      skipToast: true, signal: expect.any(AbortSignal),
    });
    expect(screen.getByText('Chỉ xem')).toBeVisible();
    expect(within(within(table).getByRole('row', { name: /An/ })).getByText('—')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Làm mới/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Lọc thành viên' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Sắp xếp thành viên')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Đi tới danh sách công việc' })).not.toBeInTheDocument();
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

  it('renders team summary KPIs, charts, and supports filtering and sorting members', async () => {
    projectContext.mockReturnValue({
      ...initialProject,
      members: [
        { id: 'user', name: 'Nguyễn Minh Quân' },
        { id: 'member-2', name: 'Trần Thu Hà' },
        { id: 'member-3', name: 'Lê Hoàng Nam' },
      ],
    });
    request.mockResolvedValue(
      response({
        projectId: 'project',
        generatedAt,
        unassignedTaskCount: 0,
        members: [
          { ...person, userId: 'user', role: 'OWNER', totalTasks: 3, todo: 1, inProgress: 2, openTasks: 3, overdueTasks: 1, completionRate: 0 },
          { ...person, userId: 'member-2', role: 'MEMBER', totalTasks: 10, todo: 1, inProgress: 2, review: 3, done: 4, openTasks: 6, overdueTasks: 0, completionRate: 40 },
          { ...person, userId: 'member-3', role: 'VIEWER', totalTasks: 0, openTasks: 0, completionRate: 0 },
        ],
      }),
    );

    render(page());
    const table = await screen.findByRole('table', { name: 'Tiến độ theo thành viên' });

    expect(screen.getByTestId('apex-chart-donut')).toBeVisible();
    expect(screen.getByTestId('apex-chart-bar')).toBeVisible();
    expect(screen.getByText('4 / 13 lượt phân công đã hoàn thành')).toBeVisible();
    expect(screen.getByText('2/3')).toBeVisible();

    const rowsByDefaultWorkload = within(table).getAllByRole('row').slice(1);
    expect(rowsByDefaultWorkload.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Trần Thu Hà'),
      expect.stringContaining('Nguyễn Minh Quân'),
      expect.stringContaining('Lê Hoàng Nam'),
    ]);

    fireEvent.click(screen.getByRole('button', { name: /Quá hạn/ }));
    const overdueRows = within(screen.getByRole('table', { name: 'Tiến độ theo thành viên' })).getAllByRole('row').slice(1);
    expect(overdueRows).toHaveLength(1);
    expect(overdueRows[0]).toHaveTextContent('Nguyễn Minh Quân');

    fireEvent.click(screen.getByRole('button', { name: /Tất cả/ }));
    fireEvent.change(screen.getByLabelText('Sắp xếp thành viên'), { target: { value: 'name' } });
    const rowsByName = within(screen.getByRole('table', { name: 'Tiến độ theo thành viên' })).getAllByRole('row').slice(1);
    expect(rowsByName.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Lê Hoàng Nam'),
      expect.stringContaining('Nguyễn Minh Quân'),
      expect.stringContaining('Trần Thu Hà'),
    ]);
  });
});
