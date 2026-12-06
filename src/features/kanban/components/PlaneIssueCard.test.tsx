import { render, screen } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { PlaneIssueCard } from 'app/pages/projects/components/PlaneIssueCard';
import { toIssue, withIssueLabels } from '../mappers';

vi.mock('app/pages/projects/context/ProjectContext', () => ({
  useProject: () => ({
    members: [
      { id: 'a', name: 'An' }, { id: 'b', name: 'Bình' },
      { id: 'c', name: 'Chi' }, { id: 'd', name: 'Dũng' },
    ],
    columns: [{ id: 'review-uuid', title: 'Cần kiểm tra', statusGroup: 'REVIEW' }],
    canWriteTasks: false,
    setActiveModalIssue: vi.fn(),
  }),
}));

describe('Kanban cards', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }));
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
});
