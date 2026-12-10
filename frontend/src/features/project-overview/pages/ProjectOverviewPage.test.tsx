import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Activity } from 'src/features/activity/types';
import type { AlertsPage, AlertType, ProjectAlert } from '../types';
import ProjectOverviewPage from './ProjectOverviewPage';

const { project, dashboard, alerts, activity, membership } = vi.hoisted(() => ({
  project: {
    activeProjectId: 'alpha',
    activeProject: { _id: 'alpha', name: 'Dự án Alpha', identifier: 'ALPHA', description: 'Mô tả dự án', status: 'ACTIVE' },
    members: [{ id: 'member-1', name: 'An' }],
    canCreateTasks: true,
    setIsCreateModalOpen: vi.fn(),
  },
  dashboard: vi.fn(), alerts: vi.fn(), activity: vi.fn(), membership: vi.fn(),
}));

vi.mock('app/pages/projects/context/ProjectContext', () => ({ useProject: () => project }));
vi.mock('api/analytics.api', () => ({ getProjectDashboardApi: dashboard }));
vi.mock('api/board.api', () => ({ getProjectAlertsApi: alerts }));
vi.mock('api/workspace.api', () => ({ getMyProjectMembershipApi: membership }));
vi.mock('src/features/activity/api', () => ({ listActivities: activity }));
vi.mock('react-apexcharts', () => ({
  default: ({ type }: { type?: string }) => <div data-testid={`apex-chart-${type ?? 'unknown'}`} />,
}));

const taskStats = { totalTasks: 8, tasksByStatus: { todo: 2, inProgress: 2, review: 1, done: 3 }, completionRate: 37.5, overdueTasks: { count: 2 }, completedLateTasks: { count: 1 } };
const generatedAt = '2026-12-07T03:00:00Z';
const overdue = { taskId: 'task-1', title: 'Việc quá hạn', status: 'REVIEW', type: 'OVERDUE', code: 'ALPHA-1', dueDate: '2026-12-06T03:00:00Z', assigneeIds: ['member-1'] } satisfies ProjectAlert;
const dueSoon = { ...overdue, type: 'DUE_SOON', taskId: 'task-2', title: 'Việc sắp đến hạn', dueDate: '2026-12-07T06:00:00Z' } satisfies ProjectAlert;
const requirement = { type: 'REQUIREMENT_WITHOUT_TASK', requirementId: 'req-1', title: 'Yêu cầu mẫu' } satisfies ProjectAlert;
const event = {
  id: 'activity-1', eventId: 'event-1', source: 'WORK', projectId: 'alpha', actorId: 'member-1', actorName: null,
  action: 'TASK_CREATED', entityType: 'TASK', entityId: 'task-1', summary: 'Created a task', metadata: { code: 'ALPHA-1' }, occurredAt: generatedAt, recordedAt: generatedAt,
} satisfies Activity;

function alertPage(type: AlertType, items: ProjectAlert[] = [], page = 1, total = items.length, totalPages = 1): AlertsPage {
  return { counts: { [type]: total }, generatedAt, dueSoonThrough: '2026-12-09', items, meta: { page, limit: 5, total, totalPages } };
}

const page = () => <MemoryRouter><ProjectOverviewPage /></MemoryRouter>;

beforeEach(() => {
  vi.resetAllMocks();
  project.activeProjectId = 'alpha';
  project.activeProject.status = 'ACTIVE';
  project.canCreateTasks = true;
  dashboard.mockResolvedValue({ data: { statusCode: 200, data: taskStats } });
  alerts.mockImplementation(async (_projectId: string, { type }: { type: AlertType }) => ({
    data: alertPage(type, type === 'OVERDUE' ? [overdue] : type === 'DUE_SOON' ? [dueSoon] : type === 'REQUIREMENT_WITHOUT_TASK' ? [requirement] : []),
  }));
  activity.mockResolvedValue({ items: [event] });
  membership.mockResolvedValue({ data: { role: 'OWNER', projectStatus: 'ACTIVE' } });
});

describe('project overview', () => {
  it('renders the dashboard figures and keeps alert types and activity links distinct', async () => {
    render(page());
    expect(await screen.findByText('37,5%')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cơ cấu trạng thái' })).toBeInTheDocument();
    expect(screen.getByTestId('apex-chart-donut')).toBeInTheDocument();
    expect(screen.getByText('Tổng công việc').nextElementSibling).toHaveTextContent('8');
    expect(screen.getByText('Hoàn thành trễ').nextElementSibling).toHaveTextContent('1');
    expect(screen.getByText('trong số 5 công việc chưa hoàn thành')).toBeInTheDocument();
    const overdueGroup = screen.getByRole('region', { name: /^Quá hạn/ });
    const upcomingGroup = screen.getByRole('region', { name: /^Sắp đến hạn/ });
    expect(await within(overdueGroup).findByRole('link', { name: overdue.title })).toHaveAttribute('href', '/projects/alpha/kanban?task=task-1');
    expect(await within(upcomingGroup).findByText('Hôm nay')).toBeInTheDocument();
    expect(within(upcomingGroup).queryByText(overdue.title)).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Yêu cầu mẫu' })).toHaveAttribute('href', '/projects/requirements?projectId=alpha');
    expect(screen.getByRole('link', { name: 'Xem tất cả' })).toHaveAttribute('href', '/projects/alpha/activity');
    expect(await screen.findByRole('link', { name: /Đã tạo công việc/ })).toBeInTheDocument();
    expect(screen.getByText('An')).toBeInTheDocument();
    expect(screen.getByText('Đã tạo công việc mới')).toBeInTheDocument();
    expect(screen.queryByText(event.summary)).not.toBeInTheDocument();
  });

  it.each(['MEMBER', 'VIEWER'])('loads eligible sections independently as %s', async (role) => {
    dashboard.mockRejectedValue({ status: 403 });
    membership.mockResolvedValue({ data: { role, projectStatus: 'ACTIVE' } });
    alerts.mockImplementation(async (_projectId: string, { type }: { type: AlertType }) => {
      if (type === 'BLOCKED') throw { status: 503 };
      return { data: alertPage(type) };
    });
    render(page());
    expect(await screen.findByText('Bạn không có quyền xem thống kê của dự án này.')).toBeInTheDocument();
    expect(await screen.findByText('Không có công việc quá hạn')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Xem tất cả' })).toBeInTheDocument();
    expect(alerts.mock.calls.map(([, params]) => params.type)).toEqual(['OVERDUE', 'DUE_SOON', 'BLOCKED']);
    expect(screen.queryByText('Yêu cầu chưa có task')).not.toBeInTheDocument();
    const blocked = screen.getByRole('region', { name: 'Bị chặn' });
    fireEvent.click(within(blocked).getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(alerts).toHaveBeenCalledTimes(4));
    expect(alerts.mock.lastCall?.[1].type).toBe('BLOCKED');
  });

  it('uses totalPages on the Docker response and merges the second page without duplicates', async () => {
    alerts.mockImplementation(async (_projectId: string, { type, page }: { type: AlertType; page: number }) => ({
      data: type === 'OVERDUE'
        ? alertPage(type, page === 1 ? [overdue] : [overdue, { ...overdue, taskId: 'task-3', title: 'Trang kế tiếp' }], page, 2, 2)
        : alertPage(type),
    }));
    render(page());
    fireEvent.click(await screen.findByRole('button', { name: 'Xem thêm' }));
    expect(await screen.findByText('Trang kế tiếp')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: overdue.title })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Xem thêm' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    await waitFor(() => expect(screen.queryByText('Trang kế tiếp')).not.toBeInTheDocument());
    expect(await screen.findByRole('button', { name: 'Xem thêm' })).toBeInTheDocument();
    expect(activity).toHaveBeenCalledTimes(2);
  });

  it('shows the empty call to action only with create access and gives closed projects a read-only banner', async () => {
    dashboard.mockResolvedValue({ data: { ...taskStats, totalTasks: 0, completionRate: 0 } });
    activity.mockResolvedValue({ items: [] });
    const { rerender } = render(page());
    expect(await screen.findByText('Dự án chưa có công việc nào')).toBeInTheDocument();
    expect(await screen.findByText('Chưa có hoạt động nào')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    const create = await screen.findByRole('link', { name: 'Tạo công việc' });
    fireEvent.click(create);
    expect(project.setIsCreateModalOpen).toHaveBeenCalledWith(true);
    project.activeProjectId = 'beta';
    project.activeProject.status = 'CLOSED';
    membership.mockResolvedValue({ data: { role: 'OWNER', projectStatus: 'CLOSED' } });
    rerender(page());
    expect(await screen.findByText('Dự án đã đóng, chỉ xem.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tạo công việc' })).not.toBeInTheDocument();
  });

  it('hides a denied requirement group and rechecks membership after a 403', async () => {
    alerts.mockImplementation(async (_projectId: string, { type }: { type: AlertType }) => {
      if (type === 'REQUIREMENT_WITHOUT_TASK') throw { status: 403 };
      return { data: alertPage(type) };
    });
    render(page());
    await waitFor(() => expect(membership).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Yêu cầu chưa có task')).not.toBeInTheDocument();
    expect(alerts.mock.calls.filter(([, { type }]) => type === 'REQUIREMENT_WITHOUT_TASK')).toHaveLength(1);
  });

  it('keeps the activity 403 state without exposing rows and reloads access', async () => {
    activity.mockRejectedValue({ statusCode: 403, message: 'Forbidden' });
    membership.mockResolvedValueOnce({ data: { role: 'OWNER' } }).mockResolvedValueOnce({ data: { role: null } });
    render(page());
    expect(await screen.findByText('Bạn không còn quyền xem nhật ký của dự án này.')).toBeInTheDocument();
    await waitFor(() => expect(membership).toHaveBeenCalledTimes(2));
    const recent = screen.getByRole('region', { name: 'Hoạt động gần đây' });
    expect(within(recent).queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument();
    expect(within(recent).queryByRole('link', { name: 'Xem tất cả' })).not.toBeInTheDocument();
  });

  it('aborts in-flight requests on project change and ignores late data', async () => {
    let resolveOld: (result: unknown) => void = () => {};
    dashboard.mockReturnValueOnce(new Promise((resolve) => { resolveOld = resolve; }));
    const { rerender } = render(page());
    expect(screen.getByRole('status', { name: 'Đang tải thống kê' })).toBeInTheDocument();
    const signal = dashboard.mock.calls[0]?.[1].signal as AbortSignal;
    project.activeProjectId = 'beta';
    dashboard.mockResolvedValue({ data: { ...taskStats, totalTasks: 100 } });
    rerender(page());
    expect(signal.aborted).toBe(true);
    expect(await screen.findByText('100')).toBeInTheDocument();
    await act(async () => resolveOld({ data: { ...taskStats, totalTasks: 888 } }));
    expect(screen.queryByText('888')).not.toBeInTheDocument();
  });
});
