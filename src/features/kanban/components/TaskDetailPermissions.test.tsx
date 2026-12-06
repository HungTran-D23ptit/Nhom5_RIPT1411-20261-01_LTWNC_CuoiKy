import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlaneIssueModal } from 'app/pages/projects/components/PlaneIssueModal';
import { PlanePeekOverview } from 'app/pages/projects/components/PlanePeekOverview';

const project = vi.hoisted(() => ({
  activeProjectId: 'project-1',
  canWriteTasks: false,
  canCommentTasks: false,
  canDeleteTasks: false,
  canCreateTasks: false,
  columns: [{ id: 'review', title: 'Review', statusGroup: 'REVIEW' }],
  members: [],
  labels: [],
  projectMeta: { name: 'Dự án thử' },
  currentUser: { id: 'user' },
  peekMode: 'side-peek',
  activeModalIssue: {
    id: 'task-1',
    key: 'TASK-1',
    title: 'Công việc mẫu',
    description: 'Mô tả hiện có',
    columnId: 'review',
    dueDate: '2026-12-10',
    subtasks: [{ id: 'item-1', title: 'Mục đã lưu', completed: true }],
    comments: [{ id: 'comment-1', content: 'Bình luận đã lưu', authorName: 'Owner', createdAt: '2026-12-06T09:00:00Z' }],
  },
}));

vi.mock('app/pages/projects/context/ProjectContext', () => ({ useProject: () => project }));

describe.each([
  ['hộp thoại', PlaneIssueModal],
  ['ngăn chi tiết', PlanePeekOverview],
] as const)('quyền trong %s', (_, Detail) => {
  beforeEach(() => {
    project.canWriteTasks = false;
    project.canCommentTasks = false;
    project.canDeleteTasks = false;
  });

  it('cho Viewer xem nội dung hiện có và ẩn các thao tác ghi', () => {
    render(<Detail />);
    expect(screen.getByDisplayValue('Công việc mẫu')).toHaveAttribute('readonly');
    expect(screen.getByText('Bình luận đã lưu')).toBeInTheDocument();
    expect(screen.getByText('Mục đã lưu')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(screen.queryByPlaceholderText(/thêm mục/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/viết phản hồi|viết bình luận/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gửi' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /xóa thẻ/i })).not.toBeInTheDocument();
  });

  it('hiện thao tác cho người có quyền chỉnh sửa và bình luận', () => {
    project.canWriteTasks = true;
    project.canCommentTasks = true;
    render(<Detail />);
    expect(screen.getByRole('checkbox')).toBeEnabled();
    expect(screen.getByPlaceholderText(/thêm mục/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeEnabled();
    expect(screen.getByLabelText(/hạn chót/i)).toBeDisabled();
    expect(screen.getByLabelText(/hạn chót/i)).toHaveValue('2026-12-10');
  });
});
