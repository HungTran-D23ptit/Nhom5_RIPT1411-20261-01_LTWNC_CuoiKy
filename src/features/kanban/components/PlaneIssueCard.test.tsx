import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { PlaneIssueCard, PlaneIssueCardView } from 'app/pages/projects/components/PlaneIssueCard';
import { toIssue, withIssueLabels } from '../mappers';

const setActiveModalIssue = vi.fn();
const moveTask = vi.fn();
const requestTaskDeletion = vi.fn();

const mockBoardContext = {
  members: [
    { id: 'a', name: 'An' }, { id: 'b', name: 'Bình' },
    { id: 'c', name: 'Chi' }, { id: 'd', name: 'Dũng' },
  ],
  columns: [
    { id: 'todo-uuid', title: 'To Do', statusGroup: 'TODO' },
    { id: 'review-uuid', title: 'Cần kiểm tra', statusGroup: 'REVIEW' },
  ],
  role: 'OWNER',
  canWriteTasks: true,
  canDeleteTasks: true,
  isProjectClosed: false,
  displayProperties: undefined,
  permissionsForTask: () => ({ edit: true, assign: true }),
  hasProjectPermission: () => true,
  setActiveModalIssue,
  moveTask,
  requestTaskDeletion,
};

vi.mock('app/pages/projects/context/ProjectContext', () => ({
  useProject: () => mockBoardContext,
}));

describe('Kanban cards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the shared identifiers, colored labels, avatars and both waiting badges', () => {
    const row = toIssue({
      id: '1', code: 'WORK-1', title: 'Chuẩn bị bản xem trước', columnId: 'review-uuid',
      status: 'REVIEW', priority: 'NONE', labelIds: ['ui'],
      assigneeIds: ['a', 'b', 'c', 'd'], dueDate: '2020-12-01', version: 2,
    });
    const issue = withIssueLabels(row, new Map([['ui', { id: 'ui', color: '#2563eb', name: 'Giao diện' }]]));
    const badge = { blocked: true, blockingTaskIds: ['prerequisite'] };
    const { rerender } = render(<PlaneIssueCard issue={issue} badge={badge} canWrite={false} />);
    expect(screen.getByText('WORK-1')).toBeInTheDocument();
    expect(screen.getByTitle('None')).toBeInTheDocument();
    expect(screen.getByText('Chờ duyệt')).toBeInTheDocument();
    expect(screen.getByText('Bị chặn')).toBeInTheDocument();
    expect(screen.getByText('Giao diện')).toBeInTheDocument();
    expect(screen.getByText('+1')).toHaveAttribute('title', 'Dũng');
    expect(screen.getByText('01/12')).toHaveAttribute('title', 'Quá hạn · 01/12/2020');
    expect(screen.getByRole('article')).toHaveAttribute('draggable', 'false');
    rerender(<PlaneIssueCard issue={{ ...issue, status: 'DONE' }} badge={undefined} canWrite={false} />);
    expect(screen.getByText('01/12')).toHaveAttribute('title', 'Hạn chót · 01/12/2020');
    rerender(<PlaneIssueCard issue={{ ...issue, dueDate: '' }} badge={undefined} canWrite={false} />);
    expect(screen.queryByText('01/12')).not.toBeInTheDocument();
  });

  it('handles user interactions with RTL + userEvent for opening detail, move menu and delete action', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    const row = toIssue({
      id: '2', code: 'WORK-2', title: 'Triển khai Kanban kéo thả', columnId: 'todo-uuid',
      status: 'TODO', priority: 'HIGH', labelIds: [], assigneeIds: ['a'], version: 1,
    });

    render(<PlaneIssueCard issue={row} canWrite onMove={onMove} />);

    await user.click(screen.getByRole('button', { name: 'Triển khai Kanban kéo thả' }));
    expect(setActiveModalIssue).toHaveBeenCalledWith(row);

    await user.click(screen.getByRole('button', { name: 'Thao tác cho WORK-2' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Di chuyển thẻ' }));
    expect(onMove).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Thao tác cho WORK-2' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Xóa công việc' }));
    expect(requestTaskDeletion).toHaveBeenCalledWith([row]);
  });

  it('prevents sibling cards from re-rendering when another card updates', () => {
    const permissionsSpy = vi.fn(() => ({ edit: true, assign: true }));
    const stableContext = { ...mockBoardContext, permissionsForTask: permissionsSpy };
    const cardA = toIssue({
      id: 'a1', code: 'WORK-10', title: 'Card A', columnId: 'todo-uuid', status: 'TODO', priority: 'LOW', version: 1,
    });
    const cardB = toIssue({
      id: 'b1', code: 'WORK-11', title: 'Card B', columnId: 'todo-uuid', status: 'TODO', priority: 'LOW', version: 1,
    });
    const stableDragStart = vi.fn();
    const stableDragEnd = vi.fn();

    const { rerender } = render(
      <div>
        <PlaneIssueCardView
          issue={cardA}
          canWrite
          isDraggable
          onDragStartCard={stableDragStart}
          onDragEnd={stableDragEnd}
          boardContext={stableContext}
        />
        <PlaneIssueCardView
          issue={cardB}
          canWrite
          isDraggable
          onDragStartCard={stableDragStart}
          onDragEnd={stableDragEnd}
          boardContext={stableContext}
        />
      </div>,
    );

    expect(permissionsSpy).toHaveBeenCalledWith(cardA);
    expect(permissionsSpy).toHaveBeenCalledWith(cardB);
    permissionsSpy.mockClear();

    const updatedCardA = { ...cardA, columnId: 'review-uuid', status: 'REVIEW', version: 2 };
    rerender(
      <div>
        <PlaneIssueCardView
          issue={updatedCardA}
          canWrite
          isDraggable
          onDragStartCard={stableDragStart}
          onDragEnd={stableDragEnd}
          boardContext={stableContext}
        />
        <PlaneIssueCardView
          issue={cardB}
          canWrite
          isDraggable
          onDragStartCard={stableDragStart}
          onDragEnd={stableDragEnd}
          boardContext={stableContext}
        />
      </div>,
    );

    expect(permissionsSpy).toHaveBeenCalledTimes(1);
    expect(permissionsSpy).toHaveBeenCalledWith(updatedCardA);
    expect(permissionsSpy).not.toHaveBeenCalledWith(cardB);
  });
});
