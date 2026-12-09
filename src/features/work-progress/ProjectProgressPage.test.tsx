import { act, render, screen, waitFor } from '@testing-library/react';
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

const emptyPerson = {
  userId: 'user',
  totalTasks: 0,
  todo: 0,
  inProgress: 0,
  review: 0,
  done: 0,
  openTasks: 0,
  overdueTasks: 0,
  completionRate: 0,
};

const activePerson = {
  userId: 'user',
  totalTasks: 5,
  todo: 1,
  inProgress: 1,
  review: 1,
  done: 2,
  openTasks: 3,
  overdueTasks: 1,
  completionRate: 40,
};

const initialProject = {
  activeProjectId: 'project',
  currentUser: { id: 'user', name: 'Nguyễn Minh Quân' },
  role: 'OWNER',
  accessStatus: 'ready',
  taskDataRevision: 0,
  reloadTaskAccess,
};

const generatedAt = '2025-01-01T07:00:00.000Z';
const emptyPersonal = { projectId: 'project', generatedAt, member: emptyPerson };
const activePersonal = { projectId: 'project', generatedAt, member: activePerson };
const response = (data: unknown) => ({ data: { success: true, data } });
const page = () => <MemoryRouter><ProjectProgressPage /></MemoryRouter>;

describe('ProjectProgressPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    projectContext.mockReturnValue(initialProject);
  });

  it('requests the personal endpoint for Owner and displays personal KPIs, chart, and Owner badge', async () => {
    request.mockResolvedValue(response(activePersonal));
    render(page());

    expect(await screen.findByRole('heading', { name: 'Tiến độ của tôi' })).toBeVisible();
    expect(request).toHaveBeenCalledExactlyOnceWith('/api/work/projects/project/progress/me', {
      skipToast: true,
      signal: expect.any(AbortSignal),
    });
    expect(screen.getByText('Chủ dự án')).toBeVisible();
    expect(screen.getByText('2 / 5 công việc đã hoàn thành')).toBeVisible();
    expect(screen.getByTestId('apex-chart-donut')).toBeVisible();
    expect(screen.getByText('Cần ưu tiên xử lý sớm')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Xem việc của tôi' })).toHaveAttribute(
      'href',
      '/projects/project/my-issues',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('distinguishes no assigned tasks (—) from 0% completion rate', async () => {
    request.mockResolvedValueOnce(response(emptyPersonal));
    const { rerender } = render(page());

    expect(await screen.findByText('Bạn chưa có công việc được giao trong dự án này.')).toBeVisible();
    expect(screen.getByTitle('Chưa có công việc được giao')).toHaveTextContent('—');

    request.mockResolvedValueOnce(
      response({
        projectId: 'project',
        generatedAt,
        member: { ...emptyPerson, totalTasks: 2, todo: 2, openTasks: 2, completionRate: 0 },
      }),
    );
    projectContext.mockReturnValue({ ...initialProject, taskDataRevision: 1 });
    rerender(page());

    expect(await screen.findByText('0 / 2 công việc đã hoàn thành')).toBeVisible();
    expect(screen.getByText('Tỷ lệ hoàn thành: 0%')).toBeVisible();
  });

  it('waits for membership and requests only the personal endpoint for a Member', async () => {
    projectContext.mockReturnValue({ ...initialProject, role: undefined, accessStatus: 'loading' });
    request.mockResolvedValue(response(emptyPersonal));
    const { rerender } = render(page());
    expect(request).not.toHaveBeenCalled();

    projectContext.mockReturnValue({ ...initialProject, role: 'MEMBER' });
    rerender(page());
    expect(await screen.findByRole('heading', { name: 'Tiến độ của tôi' })).toBeVisible();
    expect(screen.getByText('Thành viên')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Xem việc của tôi' })).toHaveAttribute(
      'href',
      '/projects/project/my-issues',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledExactlyOnceWith('/api/work/projects/project/progress/me', {
      skipToast: true,
      signal: expect.any(AbortSignal),
    });
  });

  it('shows empty personal progress for Viewer without sending progress requests', () => {
    projectContext.mockReturnValue({ ...initialProject, role: 'VIEWER' });
    render(page());

    expect(request).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Tiến độ của tôi' })).toBeVisible();
    expect(screen.getByText('Người xem')).toBeVisible();
    expect(screen.getByText('Bạn chưa có công việc được giao trong dự án này.')).toBeVisible();
    expect(screen.getByTitle('Chưa có công việc được giao')).toHaveTextContent('—');
    expect(screen.getByText('Chưa có công việc để hiển thị biểu đồ.')).toBeVisible();
    expect(screen.queryByText(/không có quyền/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Làm mới/ })).not.toBeInTheDocument();
  });

  it('clears personal data on 403 and switches to empty personal progress when role becomes Viewer', async () => {
    request.mockResolvedValueOnce(response(activePersonal)).mockRejectedValueOnce({ statusCode: 403 });
    const { rerender } = render(page());
    expect(await screen.findByText('2 / 5 công việc đã hoàn thành')).toBeVisible();

    projectContext.mockReturnValue({ ...initialProject, taskDataRevision: 1 });
    rerender(page());
    await waitFor(() => expect(reloadTaskAccess).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('2 / 5 công việc đã hoàn thành')).not.toBeInTheDocument();

    projectContext.mockReturnValue({ ...initialProject, role: 'VIEWER', taskDataRevision: 1 });
    rerender(page());
    expect(screen.getByText('Bạn chưa có công việc được giao trong dự án này.')).toBeVisible();
    expect(screen.getByTitle('Chưa có công việc được giao')).toHaveTextContent('—');
  });

  it('aborts and ignores results from the previous project', async () => {
    let finishPrevious: (value: ReturnType<typeof response>) => void = () => {};
    request.mockImplementationOnce(() => new Promise((resolve) => { finishPrevious = resolve; }));
    request.mockResolvedValueOnce(
      response({
        projectId: 'new-project',
        generatedAt,
        member: { ...activePerson, totalTasks: 4, done: 4, openTasks: 0, overdueTasks: 0, completionRate: 100 },
      }),
    );
    const { rerender } = render(page());
    const previousSignal: AbortSignal = request.mock.calls[0]?.[1].signal;

    projectContext.mockReturnValue({ ...initialProject, activeProjectId: 'new-project', role: 'MEMBER' });
    rerender(page());
    expect(await screen.findByText('4 / 4 công việc đã hoàn thành')).toBeVisible();
    expect(previousSignal.aborted).toBe(true);

    await act(async () => { finishPrevious(response(activePersonal)); });
    expect(screen.getByText('4 / 4 công việc đã hoàn thành')).toBeVisible();
    expect(screen.queryByText('2 / 5 công việc đã hoàn thành')).not.toBeInTheDocument();
  });
});
