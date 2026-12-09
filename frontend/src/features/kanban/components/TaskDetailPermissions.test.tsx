import { AxiosHeaders, type AxiosResponse } from 'axios';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProjectMembersApi } from 'api/workspace.api';
import { assignProjectTaskApi, createChecklistItemApi, createProjectTaskApi, deleteChecklistItemApi, getProjectTaskApi, getProjectTaskHistoryApi, getProjectTaskListApi, getTaskChecklistApi, reopenProjectTaskApi, setProjectTaskLabelsApi, updateChecklistItemApi, updateProjectTaskApi } from 'api/board.api';
import { createProjectTaskCommentApi, deleteProjectTaskCommentApi, getProjectTaskCommentsApi, updateProjectTaskCommentApi } from 'api/board.api';
import { createBlocker, getDependencies, listTaskBlockers, listTaskExtensions } from 'api/work';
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
    canReopenTasks: false, canEditChecklist: false, requestTaskDeletion: vi.fn(), refreshTaskLifecycle: vi.fn(),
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
  reopenProjectTaskApi: vi.fn(),
  getTaskChecklistApi: vi.fn(), createChecklistItemApi: vi.fn(), updateChecklistItemApi: vi.fn(), deleteChecklistItemApi: vi.fn(),
  getProjectTaskCommentsApi: vi.fn(), createProjectTaskCommentApi: vi.fn(), updateProjectTaskCommentApi: vi.fn(), deleteProjectTaskCommentApi: vi.fn(),
}));
vi.mock('api/workspace.api', async (importOriginal) => ({ ...await importOriginal<typeof import('api/workspace.api')>(), getProjectMembersApi: vi.fn() }));
vi.mock('api/work', async (importOriginal) => ({
  ...await importOriginal<typeof import('api/work')>(),
  createBlocker: vi.fn(),
  getDependencies: vi.fn(),
  listTaskBlockers: vi.fn(),
  listTaskExtensions: vi.fn(),
}));

const ok = <T,>(data: T): AxiosResponse<{ status: number; success: boolean; data: T }> => ({
  data: { status: 200, success: true, data }, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() },
});

const ownComment = {
  id: 'comment-1', authorId: 'member', content: 'Bình luận của An', version: 1,
  createdAt: '2026-12-07T03:00:00Z', updatedAt: '2026-12-07T03:00:00Z',
};
const otherComment = { ...ownComment, id: 'comment-2', authorId: 'owner', content: 'Bình luận của Bình' };

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(project, { role: 'VIEWER', canWriteTasks: false, canCommentTasks: false, canCreateTasks: false, canDeleteTasks: false,
    canReopenTasks: false, canEditChecklist: false, isCreateModalOpen: false, activeModalIssue: task });
  vi.mocked(getProjectTaskApi).mockResolvedValue(ok(task));
  vi.mocked(getProjectTaskHistoryApi).mockResolvedValue(ok({ items: [], meta: { totalPages: 0 } }));
  vi.mocked(getProjectTaskCommentsApi).mockResolvedValue(ok({ items: [], meta: { totalPages: 0 } }));
  vi.mocked(getDependencies).mockResolvedValue(ok({ prerequisites: [] }));
  vi.mocked(listTaskExtensions).mockResolvedValue(ok({ items: [] }));
  vi.mocked(listTaskBlockers).mockResolvedValue({ ...ok(null), data: { items: [] } } as unknown as AxiosResponse);
  vi.mocked(createBlocker).mockResolvedValue({ ...ok(null), data: { id: 'blocker-1' } } as unknown as AxiosResponse);
  vi.mocked(getProjectTaskListApi).mockResolvedValue(ok({ items: [], meta: { totalPages: 0 } }));
  vi.mocked(getTaskChecklistApi).mockResolvedValue(ok({ items: [], progress: { completed: 0, total: 0, percent: 0 }, version: 1 }));
});

describe('Work Task', () => {
  it('loads detail by its project and task ID and gives Viewer a read-only view', async () => {
    vi.mocked(getProjectTaskCommentsApi).mockResolvedValue(ok({ items: [ownComment], meta: { totalPages: 1 } }));
    render(<PlanePeekOverview linkedTaskId="task-1" />);
    expect(await screen.findByRole('heading', { name: task.title })).toBeInTheDocument();
    expect(getProjectTaskApi).toHaveBeenCalledWith(task.projectId, task.id, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(screen.getByText('07/12/2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chuyển người phụ trách' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa công việc' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mở lại công việc' })).not.toBeInTheDocument();
    expect(await screen.findByText('Chưa có checklist')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm mục' })).not.toBeInTheDocument();
    expect(await screen.findByText(ownComment.content)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Viết bình luận' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa bình luận của An' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa bình luận của An' })).not.toBeInTheDocument();
    expect(getProjectTaskHistoryApi).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Lịch sử' }));
    expect(await screen.findByText('Chưa có lịch sử thay đổi.')).toBeInTheDocument();
  });

  it('lets a Member comment on another assignee’s task and edit or delete only their own comment', async () => {
    Object.assign(project, { role: 'MEMBER', canCommentTasks: true });
    vi.mocked(getProjectTaskApi).mockResolvedValue(ok({ ...task, assigneeId: 'owner', assigneeIds: ['owner'] }));
    vi.mocked(getProjectTaskCommentsApi).mockResolvedValue(ok({ items: [otherComment], meta: { totalPages: 1 } }));
    vi.mocked(createProjectTaskCommentApi).mockResolvedValue(ok(ownComment));
    render(<PlanePeekOverview />);
    await screen.findByText(otherComment.content);
    expect(screen.queryByRole('button', { name: 'Sửa bình luận của Bình' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa bình luận của Bình' })).not.toBeInTheDocument();
    vi.mocked(getProjectTaskCommentsApi).mockResolvedValue(ok({ items: [ownComment, otherComment], meta: { totalPages: 1 } }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Viết bình luận' }), { target: { value: `  ${ownComment.content}  ` } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi' }));
    expect(createProjectTaskCommentApi).toHaveBeenCalledWith(task.projectId, task.id, { content: ownComment.content }, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    const edit = await screen.findByRole('button', { name: 'Sửa bình luận của An' });
    await waitFor(() => expect(edit).toBeEnabled());
    const updated = { ...ownComment, content: 'Nội dung đã lưu', version: 2, updatedAt: '2026-12-07T04:00:00Z' };
    vi.mocked(updateProjectTaskCommentApi).mockResolvedValue(ok(updated));
    vi.mocked(getProjectTaskCommentsApi).mockResolvedValue(ok({ items: [updated, otherComment], meta: { totalPages: 1 } }));
    fireEvent.click(edit);
    fireEvent.change(screen.getByRole('textbox', { name: 'Sửa nội dung bình luận' }), { target: { value: updated.content } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(screen.getByText(updated.content)).toBeInTheDocument());
    expect(screen.getByText('Đã chỉnh sửa')).toBeInTheDocument();
    expect(updateProjectTaskCommentApi).toHaveBeenCalledWith(task.projectId, task.id, ownComment.id,
      { content: updated.content, version: 1 }, expect.objectContaining({ signal: expect.any(AbortSignal) }));

    const remove = screen.getByRole('button', { name: 'Xóa bình luận của An' });
    await waitFor(() => expect(remove).toBeEnabled());
    vi.mocked(deleteProjectTaskCommentApi).mockResolvedValue({ ...ok(null), status: 204 });
    vi.mocked(getProjectTaskCommentsApi).mockResolvedValue(ok({ items: [otherComment], meta: { totalPages: 1 } }));
    fireEvent.click(remove);
    expect(within(screen.getByRole('form', { name: 'Xóa bình luận' })).getByText(updated.content)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận xóa' }));
    await waitFor(() => expect(screen.queryByText(updated.content)).not.toBeInTheDocument());
    expect(deleteProjectTaskCommentApi).toHaveBeenCalledWith(task.projectId, task.id, ownComment.id, 2, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('preserves the draft on a comment conflict and waits for confirmation with the fetched version', async () => {
    Object.assign(project, { role: 'MEMBER', canCommentTasks: true });
    vi.mocked(getProjectTaskCommentsApi).mockResolvedValue(ok({ items: [ownComment], meta: { totalPages: 1 } }));
    render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa bình luận của An' }));
    const input = screen.getByRole('textbox', { name: 'Sửa nội dung bình luận' });
    fireEvent.change(input, { target: { value: 'Bản nháp của tôi' } });
    vi.mocked(updateProjectTaskCommentApi).mockRejectedValueOnce({ status: 409, detail: { code: 'COMMENT_VERSION_CONFLICT', currentVersion: 2 } });
    vi.mocked(getProjectTaskCommentsApi).mockResolvedValue(ok({ items: [{ ...ownComment, version: 3, content: 'Bản đã sửa ở phiên khác' }], meta: { totalPages: 1 } }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText(/Bản đã sửa ở phiên khác/)).toBeInTheDocument();
    expect(input).toHaveValue('Bản nháp của tôi');
    expect(updateProjectTaskCommentApi).toHaveBeenCalledTimes(1);

    const saved = { ...ownComment, version: 4, content: 'Bản nháp của tôi' };
    vi.mocked(updateProjectTaskCommentApi).mockResolvedValue(ok(saved));
    vi.mocked(getProjectTaskCommentsApi).mockResolvedValue(ok({ items: [saved], meta: { totalPages: 1 } }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(screen.getByText(saved.content)).toBeInTheDocument());
    expect(updateProjectTaskCommentApi).toHaveBeenLastCalledWith(task.projectId, task.id, ownComment.id,
      { content: saved.content, version: 3 }, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('keeps the current comment page on load failure and retries the failed page', async () => {
    vi.mocked(getProjectTaskCommentsApi)
      .mockResolvedValueOnce(ok({ items: [otherComment], meta: { totalPages: 2 } }))
      .mockRejectedValueOnce({ status: 503 })
      .mockResolvedValueOnce(ok({ items: [otherComment, ownComment], meta: { totalPages: 2 } }));
    render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Tải thêm bình luận' }));
    const error = await screen.findByRole('alert');
    expect(screen.getByText(otherComment.content)).toBeInTheDocument();
    fireEvent.click(within(error).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText(ownComment.content)).toBeInTheDocument();
    expect(screen.getAllByText(otherComment.content)).toHaveLength(1);
    expect(getProjectTaskCommentsApi).toHaveBeenLastCalledWith(task.projectId, task.id, { page: 2, limit: 20 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('ignores a pending comments response after switching to another task', async () => {
    const oldResponse = ok({ items: [ownComment], meta: { totalPages: 1 } });
    let finishOldRequest!: (response: typeof oldResponse) => void;
    vi.mocked(getProjectTaskCommentsApi)
      .mockImplementationOnce(() => new Promise((resolve) => { finishOldRequest = resolve; }))
      .mockResolvedValue(ok({ items: [otherComment], meta: { totalPages: 1 } }));
    const { rerender } = render(<PlanePeekOverview linkedTaskId={task.id} />);
    expect(await screen.findByText('Đang tải bình luận…')).toBeInTheDocument();
    const oldOptions = vi.mocked(getProjectTaskCommentsApi).mock.lastCall?.[3];
    const nextTask = { ...task, id: 'task-2' };
    vi.mocked(getProjectTaskApi).mockResolvedValue(ok(nextTask));
    rerender(<PlanePeekOverview linkedTaskId={nextTask.id} />);
    expect(await screen.findByText(otherComment.content)).toBeInTheDocument();
    expect(oldOptions).toEqual(expect.objectContaining({ signal: expect.objectContaining({ aborted: true }) }));
    await act(async () => { finishOldRequest(oldResponse); });
    expect(screen.queryByText(ownComment.content)).not.toBeInTheDocument();
  });

  it('renders the history API changes in order and keeps the history read-only', async () => {
    const previousItem = { id: 'item-1', title: 'Kiểm tra đầu ra', completed: false };
    const entry = { version: 3, actorId: 'owner', action: 'UPDATED', reason: 'Cập nhật kế hoạch', occurredAt: '2026-12-07T03:00:00Z', changes: {
      status: { before: 'TODO', after: 'IN_PROGRESS' },
      dueDate: { before: null, after: '2026-12-10T17:00:00Z' },
      assignees: { before: ['member'], after: ['owner'] },
      assigneeIds: { before: ['member'], after: null },
      checklistItems: { before: [previousItem, { id: 'item-2', title: 'Mục cũ' }], after: [{ ...previousItem, completed: true }, { id: 'item-3', title: 'Mục mới' }] },
      dependsOnTaskIds: { before: ['task-obsolete'], after: ['task-prerequisite'] },
    } };
    vi.mocked(getProjectTaskHistoryApi)
      .mockResolvedValueOnce(ok({ items: [entry], meta: { totalPages: 2 } }))
      .mockResolvedValueOnce(ok({ items: [entry, { version: 2, actorId: 'former-member', action: 'RESULT_CHANGES_REQUESTED' }], meta: { totalPages: 2 } }));
    render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lịch sử' }));
    const history = screen.getByRole('region', { name: 'Lịch sử công việc' });
    expect(await within(history).findByText('Cần làm → Đang làm')).toBeInTheDocument();
    expect(within(history).getByText('Chưa đặt → 11/12/2026')).toBeInTheDocument();
    expect(within(history).getByText('An → Bình')).toBeInTheDocument();
    expect(within(history).getByText('Kiểm tra đầu ra · Chưa xong → Đã xong')).toBeInTheDocument();
    expect(within(history).getByText('Thêm mục Mục mới')).toBeInTheDocument();
    expect(within(history).getByText('Xóa mục Mục cũ')).toBeInTheDocument();
    expect(within(history).getByText('Gỡ tiền đề task-obsolete')).toBeInTheDocument();
    expect(within(history).getByText('Thêm tiền đề task-prerequisite')).toBeInTheDocument();
    expect(within(history).getByText(/10:00/)).toHaveAttribute('datetime', entry.occurredAt);
    fireEvent.click(within(history).getByRole('button', { name: 'Tải thêm lịch sử' }));
    expect(await within(history).findByText('Yêu cầu sửa kết quả')).toBeInTheDocument();
    expect(within(history).getAllByRole('listitem')).toHaveLength(2);
    expect(within(history).getAllByRole('listitem')[0]).toHaveTextContent('Cập nhật kế hoạch');
    expect(within(history).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('saves checklist items with the shared task version and keeps acceptance separate at 100%', async () => {
    Object.assign(project, { role: 'MEMBER', canEditChecklist: true });
    const item = { id: 'item-1', title: 'Kiểm tra đầu ra', completed: false };
    vi.mocked(createChecklistItemApi).mockResolvedValue(ok({ items: [item], progress: { completed: 0, total: 1, percent: 0 }, version: 2 }));
    vi.mocked(updateChecklistItemApi)
      .mockResolvedValueOnce(ok({ items: [{ ...item, completed: true }], progress: { completed: 1, total: 1, percent: 100 }, version: 3 }))
      .mockResolvedValueOnce(ok({ items: [{ ...item, completed: true, title: 'Kiểm thử' }], progress: { completed: 1, total: 1, percent: 100 }, version: 4 }))
      .mockResolvedValueOnce(ok({ items: [{ ...item, title: 'Kiểm thử' }], progress: { completed: 0, total: 1, percent: 0 }, version: 5 }));
    vi.mocked(deleteChecklistItemApi).mockResolvedValue(ok({ items: [], progress: { completed: 0, total: 0, percent: 0 }, version: 6 }));
    render(<PlanePeekOverview />);
    await screen.findByText('Chưa có checklist');
    fireEvent.change(screen.getByRole('textbox', { name: 'Thêm mục checklist' }), { target: { value: '  Kiểm tra đầu ra  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Thêm mục' }));
    expect(createChecklistItemApi).toHaveBeenCalledWith(task.projectId, task.id, { version: 1, title: item.title });
    fireEvent.click(await screen.findByRole('checkbox', { name: item.title }));
    expect(await screen.findByText('1/1 mục đã xong · 100%')).toBeInTheDocument();
    expect(screen.getByText('Checklist đã xong. Công việc vẫn cần được nghiệm thu theo quy trình.')).toBeInTheDocument();
    expect(screen.getByText('Cần làm')).toBeInTheDocument();
    expect(updateChecklistItemApi).toHaveBeenNthCalledWith(1, task.projectId, task.id, item.id, { version: 2, completed: true });
    fireEvent.click(screen.getByRole('button', { name: `Sửa mục ${item.title}` }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Tên mục checklist' }), { target: { value: 'Kiểm thử' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu mục' }));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Kiểm thử' }));
    expect(await screen.findByText('0/1 mục đã xong · 0%')).toBeInTheDocument();
    expect(updateChecklistItemApi).toHaveBeenNthCalledWith(3, task.projectId, task.id, item.id, { version: 4, completed: false });
    fireEvent.click(screen.getByRole('button', { name: 'Xóa mục Kiểm thử' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận xóa mục' }));
    expect(await screen.findByText('Chưa có checklist')).toBeInTheDocument();
    expect(deleteChecklistItemApi).toHaveBeenCalledWith(task.projectId, task.id, item.id, 5);
  });

  it('hands the loaded task to the shared delete confirmation from detail', async () => {
    Object.assign(project, { role: 'OWNER', canDeleteTasks: true });
    render(<PlanePeekOverview linkedTaskId="task-1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa công việc' }));
    expect(project.requestTaskDeletion).toHaveBeenCalledWith([task], { hasDetails: true });
  });

  it('validates the reopen reason, keeps it on conflict and refreshes detail and history after saving', async () => {
    Object.assign(project, { role: 'OWNER', canReopenTasks: true });
    const completed = { ...task, status: 'COMPLETED', version: 4, columnId: 'done' };
    vi.mocked(getProjectTaskApi).mockResolvedValue(ok(completed));
    vi.mocked(reopenProjectTaskApi).mockRejectedValueOnce({
      status: 409, detail: { code: 'TASK_REOPEN_BLOCKED', completedDependentTaskIds: ['dependent'] },
    }).mockResolvedValue(ok({ ...task, status: 'IN_PROGRESS', version: 5, columnId: 'doing', affectedTaskIds: ['dependent'] }));
    render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Mở lại công việc' }));
    const form = screen.getByRole('form', { name: 'Mở lại công việc' });
    const reason = within(form).getByLabelText('Lý do mở lại');
    const submit = within(form).getByRole('button', { name: 'Xác nhận mở lại' });
    fireEvent.change(reason, { target: { value: '   ' } });
    fireEvent.click(submit);
    expect(await within(form).findByText('Nhập lý do mở lại công việc.')).toBeInTheDocument();
    fireEvent.change(reason, { target: { value: 'a'.repeat(1001) } });
    fireEvent.click(submit);
    expect(await within(form).findByText('Lý do mở lại tối đa 1.000 ký tự.')).toBeInTheDocument();
    expect(reopenProjectTaskApi).not.toHaveBeenCalled();
    fireEvent.change(reason, { target: { value: '  Cần kiểm thử lại  ' } });
    fireEvent.click(submit);
    expect(await within(form).findByRole('link', { name: 'dependent' })).toHaveAttribute('href', '/projects/project-1/kanban?task=dependent');
    expect(reason).toHaveValue('  Cần kiểm thử lại  ');
    vi.mocked(getProjectTaskHistoryApi).mockResolvedValue(ok({
      items: [{ action: 'REOPENED', version: 5, reason: 'Cần kiểm thử lại' }], meta: { totalPages: 1 },
    }));
    fireEvent.click(submit);
    fireEvent.click(await screen.findByRole('button', { name: 'Lịch sử' }));
    await waitFor(() => {
      const history = screen.getByRole('region', { name: 'Lịch sử công việc' });
      expect(within(history).getByText('Cần kiểm thử lại')).toBeInTheDocument();
    });
    expect(reopenProjectTaskApi).toHaveBeenLastCalledWith(task.projectId, task.id, { version: 4, reason: 'Cần kiểm thử lại' }, { skipToast: true });
    expect(project.refreshTaskLifecycle).toHaveBeenCalledWith(task.projectId);
    expect(screen.queryByRole('form', { name: 'Mở lại công việc' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mở lại công việc' })).not.toBeInTheDocument();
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
    vi.mocked(getProjectTaskHistoryApi).mockResolvedValue(ok({ items: [{
      action: 'REASSIGNED', occurredAt: '2026-12-07T03:00:00Z', actorId: 'owner', version: 2, reason: 'Bàn giao ca',
      changes: { assignees: { before: ['member'], after: ['owner'] } },
    }], meta: { totalPages: 1 } }));
    render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Chuyển người phụ trách' }));
    const assigneeTrigger = await screen.findByLabelText('Người nhận');
    await waitFor(() => expect(assigneeTrigger).toBeEnabled());
    fireEvent.click(assigneeTrigger);
    expect(await screen.findByRole('option', { name: 'Bình' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Chi' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'Bình' }));
    fireEvent.change(screen.getByLabelText('Lý do (không bắt buộc)'), { target: { value: 'Bàn giao ca' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận phân công' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Lịch sử' }));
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
    fireEvent.click(screen.getByLabelText('Ngày bắt đầu'));
    fireEvent.click(screen.getByRole('button', { name: '2026-12-07' }));
    fireEvent.click(screen.getByLabelText('Hạn hoàn thành'));
    fireEvent.click(screen.getByRole('button', { name: '2026-12-06' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tạo công việc' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Hạn hoàn thành phải từ ngày bắt đầu trở đi');
    expect(createProjectTaskApi).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText('Hạn hoàn thành'));
    fireEvent.click(screen.getByRole('button', { name: '2026-12-07' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Giao diện' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tạo công việc' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Đã tạo TASK-1');
    expect(createProjectTaskApi).toHaveBeenCalledWith(task.projectId, expect.objectContaining({ startDate: '2026-12-07', dueDate: '2026-12-07', assigneeId: 'member' }), { skipToast: true });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(project.setActiveModalIssue).toHaveBeenCalledWith(expect.objectContaining({ id: 'task-1', version: 2 })));
    expect(createProjectTaskApi).toHaveBeenCalledTimes(1);
    expect(setProjectTaskLabelsApi).toHaveBeenCalledTimes(2);
  });

  it('sends the full label selection, then an empty array to remove the labels', async () => {
    Object.assign(project, { role: 'MEMBER', canWriteTasks: true });
    project.labels.push({ id: 'label-2', name: 'API', color: '#000080' });
    try {
      vi.mocked(setProjectTaskLabelsApi)
        .mockResolvedValueOnce(ok({ labelIds: ['label-1', 'label-2'], version: 2 }))
        .mockResolvedValueOnce(ok({ labelIds: [], version: 3 }));
      render(<PlanePeekOverview />);
      fireEvent.click(await screen.findByRole('button', { name: 'Chỉnh sửa' }));
      fireEvent.click(screen.getByRole('checkbox', { name: 'Giao diện' }));
      fireEvent.click(screen.getByRole('checkbox', { name: 'API' }));
      fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
      expect(setProjectTaskLabelsApi).toHaveBeenNthCalledWith(1, task.projectId, task.id, { version: 1, labelIds: ['label-1', 'label-2'] });
      fireEvent.click(await screen.findByRole('button', { name: 'Chỉnh sửa' }));
      fireEvent.click(screen.getByRole('checkbox', { name: 'Giao diện' }));
      fireEvent.click(screen.getByRole('checkbox', { name: 'API' }));
      fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
      expect(await screen.findByText('Chưa có nhãn')).toBeInTheDocument();
      expect(setProjectTaskLabelsApi).toHaveBeenNthCalledWith(2, task.projectId, task.id, { version: 2, labelIds: [] });
    } finally {
      project.labels.pop();
    }
  });

  it('hides extension request and dependency edit controls when task.update permission is revoked', async () => {
    Object.assign(project, { role: 'MEMBER', canWriteTasks: false });
    render(<PlanePeekOverview />);
    expect(await screen.findByRole('heading', { name: task.title })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa phụ thuộc' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xem gia hạn' }));
    expect(await screen.findByText('Chưa có yêu cầu gia hạn nào.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xin gia hạn' })).not.toBeInTheDocument();
  });

  it('shows the extension request button for an assigned Member with task.update and hides it on completed tasks', async () => {
    Object.assign(project, { role: 'MEMBER', canWriteTasks: true });
    const { unmount } = render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Xem gia hạn' }));
    expect(await screen.findByRole('button', { name: 'Xin gia hạn' })).toBeInTheDocument();
    unmount();

    vi.mocked(getProjectTaskApi).mockResolvedValue(ok({ ...task, status: 'COMPLETED' }));
    render(<PlanePeekOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Xem gia hạn' }));
    expect(await screen.findByText('Chưa có yêu cầu gia hạn nào.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xin gia hạn' })).not.toBeInTheDocument();
  });

  it('toggles BlockerSection below Xem gia hạn and refreshes task detail after creating a blocker', async () => {
    Object.assign(project, { role: 'MEMBER', canWriteTasks: true });
    vi.mocked(getProjectTaskApi)
      .mockResolvedValueOnce(ok(task))
      .mockResolvedValueOnce(ok({ ...task, version: 2 }));
    vi.mocked(listTaskBlockers)
      .mockResolvedValueOnce({ ...ok(null), data: { items: [] } } as unknown as AxiosResponse)
      .mockResolvedValueOnce({
        ...ok(null),
        data: { items: [{ id: 'blocker-1', title: 'Chờ API duyệt', status: 'OPEN', createdBy: 'member', createdAt: '2026-12-07T03:00:00Z' }] },
      } as unknown as AxiosResponse);

    render(<PlanePeekOverview />);
    const extensionButton = await screen.findByRole('button', { name: 'Xem gia hạn' });
    const blockerButton = screen.getByRole('button', { name: 'Xem vướng mắc' });
    expect(extensionButton.compareDocumentPosition(blockerButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(blockerButton);
    expect(await screen.findByText('Không có blocker nào.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Báo blocker' }));
    const blockerInput = screen.getByRole('textbox', { name: 'Tiêu đề blocker' });
    fireEvent.change(blockerInput, { target: { value: 'Chờ API duyệt' } });
    fireEvent.click(within(blockerInput.closest('form')!).getByRole('button', { name: 'Báo blocker' }));

    expect(await screen.findByText('Chờ API duyệt')).toBeInTheDocument();
    expect(createBlocker).toHaveBeenCalledWith(task.projectId, task.id, { title: 'Chờ API duyệt' });
    await waitFor(() => expect(project.refreshBoard).toHaveBeenCalled());
  });
});
