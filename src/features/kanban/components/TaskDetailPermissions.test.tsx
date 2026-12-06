import { AxiosHeaders, type AxiosResponse } from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProjectMembersApi } from 'api/workspace.api';
import { assignProjectTaskApi, createProjectTaskApi, getProjectTaskApi, getProjectTaskHistoryApi, getProjectTaskListApi, setProjectTaskLabelsApi, updateProjectTaskApi } from 'api/board.api';
import { getDependencies } from 'api/work';
import { PlaneIssueModal } from 'app/pages/projects/components/PlaneIssueModal';
import { PlanePeekOverview } from 'app/pages/projects/components/PlanePeekOverview';

const { project, task } = vi.hoisted(() => {
  const task = {
    id: 'task-1', projectId: 'project-1', code: 'TASK-1', title: 'Công việc mẫu', description: 'Mô tả hiện có',
    columnId: 'todo', status: 'TODO', startDate: '2026-12-06T17:00:00Z', dueDate: '2026-12-10T16:59:59Z',
    version: 1, assigneeId: 'member', assigneeIds: ['member'], labelIds: [], dependsOnTaskIds: [], createdBy: 'member',
  };
  const project = {
    activeProjectId: 'project-1', activeModalIssue: task, role: 'VIEWER',
    canWriteTasks: false, canCommentTasks: false, canCreateTasks: false, canDeleteTasks: false,
    isCreateModalOpen: false, peekMode: 'side-peek', currentUser: { id: 'member', name: 'An' },
    columns: [{ id: 'todo', title: 'Cần làm', statusGroup: 'TODO' }],
    labels: [{ id: 'label-1', name: 'Giao diện', color: '#2563eb' }],
    members: [{ id: 'member', role: 'MEMBER', name: 'An' }, { id: 'owner', role: 'OWNER', name: 'Bình' }],
    refreshBoard: vi.fn(), reloadTaskAccess: vi.fn(), setActiveModalIssue: vi.fn(), setCreateDefaultColumnId: vi.fn(), setIsCreateModalOpen: vi.fn(),
  };
  return { project, task };
});

vi.mock('app/pages/projects/context/ProjectContext', () => ({ useProject: () => project }));
vi.mock('api/board.api', () => ({
  getProjectTaskApi: vi.fn(), getProjectTaskHistoryApi: vi.fn(), getProjectTaskListApi: vi.fn(),
  createProjectTaskApi: vi.fn(), updateProjectTaskApi: vi.fn(), assignProjectTaskApi: vi.fn(), setProjectTaskLabelsApi: vi.fn(),
}));
vi.mock('api/workspace.api', async (importOriginal) => ({ ...await importOriginal<typeof import('api/workspace.api')>(), getProjectMembersApi: vi.fn() }));
vi.mock('api/work', async (importOriginal) => ({ ...await importOriginal<typeof import('api/work')>(), getDependencies: vi.fn() }));

const ok = <T,>(data: T): AxiosResponse<{ status: number; success: boolean; data: T }> => ({
  data: { status: 200, success: true, data }, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() },
});

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(project, { role: 'VIEWER', canWriteTasks: false, canCreateTasks: false, isCreateModalOpen: false, activeModalIssue: task });
  vi.mocked(getProjectTaskApi).mockResolvedValue(ok(task));
  vi.mocked(getProjectTaskHistoryApi).mockResolvedValue(ok({ items: [], meta: { totalPages: 0 } }));
  vi.mocked(getDependencies).mockResolvedValue(ok({ prerequisites: [] }));
  vi.mocked(getProjectTaskListApi).mockResolvedValue(ok({ items: [], meta: { totalPages: 0 } }));
});

describe('Work Task', () => {
  it('loads detail by its project and task ID and gives Viewer a read-only view', async () => {
    render(<PlanePeekOverview linkedTaskId="task-1" />);
    expect(await screen.findByRole('heading', { name: task.title })).toBeInTheDocument();
    expect(getProjectTaskApi).toHaveBeenCalledWith(task.projectId, task.id, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(screen.getByText('07/12/2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chuyển người phụ trách' })).not.toBeInTheDocument();
  });

  it('sends only editable text fields and keeps the draft until a version conflict is resolved', async () => {
    Object.assign(project, { role: 'MEMBER', canWriteTasks: true });
    vi.mocked(getProjectTaskApi).mockResolvedValueOnce(ok(task)).mockResolvedValue(ok({ ...task, version: 2, description: 'Đổi từ phiên khác' }));
    vi.mocked(updateProjectTaskApi).mockRejectedValueOnce({ status: 409, detail: { code: 'TASK_VERSION_CONFLICT', currentVersion: 2 } })
      .mockResolvedValue(ok({ ...task, title: 'Tên bản nháp', description: 'Đổi từ phiên khác', version: 3 }));
    render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Chỉnh sửa' }));
    expect(screen.getByLabelText('Ưu tiên')).toBeDisabled();
    expect(screen.getByLabelText('Ngày bắt đầu')).toBeDisabled();
    expect(screen.getByLabelText('Hạn hoàn thành')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Tên công việc'), { target: { value: 'Tên bản nháp' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByRole('button', { name: 'Giữ nội dung đã sửa' })).toBeInTheDocument();
    expect(screen.getByLabelText('Tên công việc')).toHaveValue('Tên bản nháp');
    expect(updateProjectTaskApi).toHaveBeenCalledTimes(1);
    expect(updateProjectTaskApi).toHaveBeenNthCalledWith(1, task.projectId, task.id, { version: 1, title: 'Tên bản nháp' }, { skipToast: true });
    fireEvent.click(screen.getByRole('button', { name: 'Giữ nội dung đã sửa' }));
    expect(screen.getByLabelText('Mô tả')).toHaveValue('Đổi từ phiên khác');
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByRole('heading', { name: 'Tên bản nháp' })).toBeInTheDocument();
    expect(updateProjectTaskApi).toHaveBeenNthCalledWith(2, task.projectId, task.id, { version: 2, title: 'Tên bản nháp' }, { skipToast: true });
  });

  it('excludes Viewers from the assignee picker and renders the previous and new assignees from history', async () => {
    Object.assign(project, { role: 'OWNER', canWriteTasks: true });
    vi.mocked(getProjectMembersApi).mockResolvedValue(ok({ members: [
      { userId: 'member', role: 'MEMBER', displayName: 'An' }, { userId: 'owner', role: 'OWNER', displayName: 'Bình' },
      { userId: 'viewer', role: 'VIEWER', roleName: 'Người xem', displayName: 'Chi' },
    ] }));
    vi.mocked(assignProjectTaskApi).mockResolvedValue(ok({ ...task, assigneeId: 'owner', assigneeIds: ['owner'], version: 2, assignedAt: '2026-12-07T03:00:00Z' }));
    vi.mocked(getProjectTaskHistoryApi).mockResolvedValueOnce(ok({ items: [], meta: { totalPages: 0 } })).mockResolvedValue(ok({ items: [{
      action: 'REASSIGNED', occurredAt: '2026-12-07T03:00:00Z', actorId: 'owner', version: 2, reason: 'Bàn giao ca',
      changes: { assignees: { before: ['member'], after: ['owner'] } },
    }], meta: { totalPages: 1 } }));
    render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Chuyển người phụ trách' }));
    expect(await screen.findByRole('option', { name: 'Bình' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Chi' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Người nhận'), { target: { value: 'owner' } });
    fireEvent.change(screen.getByLabelText('Lý do (không bắt buộc)'), { target: { value: 'Bàn giao ca' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận phân công' }));
    expect(await screen.findByText('An → Bình')).toBeInTheDocument();
    const history = screen.getByRole('region', { name: 'Lịch sử công việc' });
    expect(within(history).getByText('Bàn giao ca')).toBeInTheDocument();
    expect(within(history).getByText(/10:00/)).toHaveAttribute('datetime', '2026-12-07T03:00:00Z');
    expect(assignProjectTaskApi).toHaveBeenCalledWith(task.projectId, task.id, { version: 1, assigneeId: 'owner', reason: 'Bàn giao ca' });
  });

  it('offers self-assignment only to the Member who created the unassigned task', async () => {
    Object.assign(project, { role: 'MEMBER', canWriteTasks: true });
    vi.mocked(getProjectTaskApi).mockResolvedValue(ok({ ...task, assigneeId: null, assigneeIds: [] }));
    render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Tự nhận công việc' }));
    expect(screen.queryByLabelText('Người nhận')).not.toBeInTheDocument();
    expect(screen.getByText('Người nhận: An')).toBeInTheDocument();
  });

  it('validates date order and resumes a failed label save without creating a second task', async () => {
    Object.assign(project, { role: 'OWNER', canCreateTasks: true, canWriteTasks: true, isCreateModalOpen: true });
    vi.mocked(createProjectTaskApi).mockResolvedValue(ok(task));
    vi.mocked(setProjectTaskLabelsApi).mockRejectedValueOnce({ status: 400, message: 'Nhãn không hợp lệ' })
      .mockResolvedValue(ok({ labelIds: ['label-1'], version: 2 }));
    render(<PlaneIssueModal />);
    fireEvent.change(screen.getByLabelText('Tên công việc'), { target: { value: task.title } });
    fireEvent.change(screen.getByLabelText('Mô tả'), { target: { value: task.description } });
    fireEvent.change(screen.getByLabelText('Ngày bắt đầu'), { target: { value: '2026-12-07' } });
    fireEvent.change(screen.getByLabelText('Hạn hoàn thành'), { target: { value: '2026-12-06' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo công việc' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Hạn hoàn thành phải từ ngày bắt đầu trở đi');
    expect(createProjectTaskApi).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Hạn hoàn thành'), { target: { value: '2026-12-07' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Giao diện' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tạo công việc' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Đã tạo TASK-1');
    expect(createProjectTaskApi).toHaveBeenCalledWith(task.projectId, expect.objectContaining({ startDate: '2026-12-07', dueDate: '2026-12-07', assigneeId: 'member' }), { skipToast: true });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(project.setActiveModalIssue).toHaveBeenCalledWith(expect.objectContaining({ id: 'task-1', version: 2 })));
    expect(createProjectTaskApi).toHaveBeenCalledTimes(1);
    expect(setProjectTaskLabelsApi).toHaveBeenCalledTimes(2);
  });
});
