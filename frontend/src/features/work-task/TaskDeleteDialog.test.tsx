import { AxiosHeaders, type AxiosResponse } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteProjectTaskApi, getProjectTaskApi, getProjectTaskHistoryApi } from 'api/board.api';
import { TaskDeleteDialog } from './TaskDeleteDialog';

vi.mock('api/board.api', () => ({
  deleteProjectTaskApi: vi.fn(), getProjectTaskApi: vi.fn(), getProjectTaskHistoryApi: vi.fn(),
}));

const first = { id: 'first', code: 'TASK-001', title: 'Công việc thứ nhất', version: 3 };
const second = { id: 'second', code: 'TASK-002', title: 'Công việc thứ hai', version: 6 };
const response = <T,>(data: T, status = 200): AxiosResponse<T> => ({
  status, data, statusText: '', headers: {}, config: { headers: new AxiosHeaders() },
});
const ok = <T,>(data: T) => response({ success: true, data });
const confirm = (name = 'Xóa công việc') => fireEvent.click(screen.getByRole('button', { name }));

function show(subjects = [first], hasDetails = false) {
  const onClose = vi.fn();
  const onRemoved = vi.fn();
  const onRefresh = vi.fn();
  const request = { projectId: 'p1', subjects, hasDetails, isCurrent: () => true };
  render(<TaskDeleteDialog request={request} disabled={false} issues={[{ id: 'linked', key: 'TASK-003', title: 'Task phụ thuộc' }]}
    onClose={onClose} onRemoved={onRemoved} onRefresh={onRefresh} onAccessChanged={vi.fn()} />);
  return { onClose, onRemoved, onRefresh };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getProjectTaskApi).mockImplementation(async (_projectId, taskId) => ok(taskId === first.id ? first : second));
});

describe('Xác nhận xóa Work Task', () => {
  it('loads the current version and never sends a DELETE on cancel', async () => {
    const { onClose } = show();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xóa công việc' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(deleteProjectTaskApi).not.toHaveBeenCalled();
  });

  it('shows every returned reference and removes only the task confirmed by the API', async () => {
    vi.mocked(deleteProjectTaskApi).mockResolvedValueOnce(response('', 204)).mockRejectedValueOnce({
      status: 409, detail: { code: 'TASK_DELETE_BLOCKED', blockers: [
        { type: 'DEPENDENT_TASKS', count: 1, taskIds: ['linked'] },
        { type: 'REQUIREMENTS', count: 2 }, { type: 'EVIDENCE', count: 3 },
        { type: 'TASK_RESULTS', count: 4 }, { type: 'REPORTS', count: 5 },
      ] },
    });
    const { onClose, onRemoved } = show([first, second]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xóa 2 công việc' })).toBeEnabled());
    confirm('Xóa 2 công việc');
    expect(await screen.findByText('Đã xóa 1 công việc.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'TASK-003 · Task phụ thuộc' })).toHaveAttribute('href', '/projects/p1/kanban?task=linked');
    expect(screen.getByText('Có 2 tham chiếu yêu cầu.')).toBeInTheDocument();
    expect(screen.getByText('Có 3 minh chứng liên quan.')).toBeInTheDocument();
    expect(screen.getByText('Có 4 kết quả công việc đã nộp.')).toBeInTheDocument();
    expect(screen.getByText('Công việc có trong 5 báo cáo.')).toBeInTheDocument();
    expect(deleteProjectTaskApi).toHaveBeenNthCalledWith(1, 'p1', first.id, first.version, { skipToast: true });
    expect(deleteProjectTaskApi).toHaveBeenNthCalledWith(2, 'p1', second.id, second.version, { skipToast: true });
    expect(onRemoved).toHaveBeenCalledWith([first.id]);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText('TASK-001 · Công việc thứ nhất')).not.toBeInTheDocument();
    expect(screen.getByText('TASK-002 · Công việc thứ hai')).toBeInTheDocument();
  });

  it('requires the updated task to be checked and confirmed again after a stale version', async () => {
    vi.mocked(deleteProjectTaskApi).mockRejectedValueOnce({ status: 409, detail: { code: 'TASK_VERSION_CONFLICT', currentVersion: 4 } })
      .mockResolvedValueOnce(response('', 204));
    vi.mocked(getProjectTaskApi).mockResolvedValueOnce(ok({ ...first, version: 4, title: 'Phiên bản mới' }));
    const { onRemoved } = show([first], true);
    confirm();
    fireEvent.click(await screen.findByRole('button', { name: 'Tải lại công việc' }));
    expect(await screen.findByText('TASK-001 · Phiên bản mới')).toBeInTheDocument();
    expect(deleteProjectTaskApi).toHaveBeenCalledTimes(1);
    confirm();
    await waitFor(() => expect(onRemoved).toHaveBeenCalledWith([first.id]));
    expect(deleteProjectTaskApi).toHaveBeenLastCalledWith('p1', first.id, 4, { skipToast: true });
  });

  it('stops the batch after an ambiguous write and checks the history without resending', async () => {
    vi.mocked(deleteProjectTaskApi).mockRejectedValueOnce({ status: 504 });
    vi.mocked(getProjectTaskApi).mockRejectedValueOnce({ status: 404 });
    vi.mocked(getProjectTaskHistoryApi).mockResolvedValue(ok({ items: [{ action: 'DELETED', version: first.version + 1 }] }));
    const { onRemoved, onRefresh } = show([first, second], true);
    confirm('Xóa 2 công việc');
    expect(await screen.findByText('Chưa xác nhận được kết quả. Hãy tải lại công việc trước khi thử lại.')).toBeInTheDocument();
    expect(deleteProjectTaskApi).toHaveBeenCalledTimes(1);
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Xóa 1 công việc' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại công việc' }));
    await waitFor(() => expect(onRemoved).toHaveBeenCalledWith([first.id]));
    expect(deleteProjectTaskApi).toHaveBeenCalledTimes(1);
    expect(screen.getByText('TASK-002 · Công việc thứ hai')).toBeInTheDocument();
  });
});
