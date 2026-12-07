import { createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import KanbanPage from 'app/pages/projects/KanbanPage';

const { moveTask, context, badges } = vi.hoisted(() => ({
  moveTask: vi.fn(),
  context: { readOnly: false, allowed: true },
  badges: new Map<string, { blocked: boolean; blockingTaskIds: string[] }>(),
}));

vi.mock('app/pages/projects/components/work-task/useWorkTaskBadges', () => ({ useWorkTaskBadges: () => badges }));

vi.mock('app/pages/projects/context/ProjectContext', () => ({
  useProject: () => {
    const issues = ['a', 'b', 'c'].map((id) => ({ id, key: id.toUpperCase(), title: `Task ${id}`, columnId: 'todo', status: 'TODO', version: 1 }));
    return {
      activeProjectId: 'test', boardStatus: 'success', boardRevision: 1, unmappedTaskCount: 0, orderBy: 'manual',
      columnMeta: { todo: { taskCount: 3 }, progress: { taskCount: 0 } },
      columns: [{ id: 'todo', title: 'Cần làm', statusGroup: 'TODO' }, { id: 'progress', title: 'Đang làm', statusGroup: 'IN_PROGRESS' }],
      issues, filteredIssues: issues, moveTask, members: [], activeFilters: {}, role: 'OWNER',
      canWriteTasks: !context.readOnly, isReadOnly: context.readOnly, canPlaceTask: () => context.allowed,
      searchQuery: '', selectedAssignee: 'all', selectedPriority: 'all', selectedLabel: 'all',
    };
  },
}));

const showBoard = () => render(<MemoryRouter><KanbanPage /></MemoryRouter>);
const card = (name: string) => screen.getByRole('button', { name }).closest('article')!;
const transfer = () => ({ setData: vi.fn(), effectAllowed: '', dropEffect: '' });

describe('Kanban drop targets', () => {
  beforeEach(() => {
    moveTask.mockClear();
    context.readOnly = false;
    context.allowed = true;
    badges.clear();
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('drops before the hovered card in the same column', () => {
    showBoard();
    const dataTransfer = transfer();
    fireEvent.dragStart(card('Task c'), { dataTransfer });
    const drop = createEvent.drop(card('Task a'), { dataTransfer });
    Object.defineProperty(drop, 'clientY', { value: -1 });
    fireEvent(card('Task a'), drop);
    expect(moveTask).toHaveBeenCalledExactlyOnceWith('c', 'todo', { beforeTaskId: 'a', blocked: undefined });
  });

  it('ignores a drop on the dragged card', () => {
    showBoard();
    const dataTransfer = transfer();
    fireEvent.dragStart(card('Task b'), { dataTransfer });
    fireEvent.drop(card('Task b'), { dataTransfer });
    expect(moveTask).not.toHaveBeenCalled();
  });

  it('appends to an empty column and prevents drops from outside the board', () => {
    showBoard();
    const dataTransfer = transfer();
    const progress = screen.getByRole('region', { name: 'Đang làm' });
    fireEvent.drop(within(progress).getByText('Không có thẻ nào'), { dataTransfer });
    expect(moveTask).not.toHaveBeenCalled();
    fireEvent.dragStart(card('Task b'), { dataTransfer });
    fireEvent.drop(within(progress).getByText('Thả vào cột này'), { dataTransfer });
    expect(moveTask).toHaveBeenCalledExactlyOnceWith('b', 'progress', { beforeTaskId: null, blocked: undefined });
  });

  it('locks a destination for a known dependency and shows why', () => {
    badges.set('b', { blocked: true, blockingTaskIds: ['a'] });
    showBoard();
    const dataTransfer = transfer();
    fireEvent.dragStart(card('Task b'), { dataTransfer });
    const target = screen.getByText('Thả vào cột này');
    fireEvent.dragOver(target, { dataTransfer });
    expect(screen.getByRole('status')).toHaveTextContent('Công việc còn tiền đề chưa hoàn thành.');
    expect(dataTransfer.dropEffect).toBe('none');
    fireEvent.drop(target, { dataTransfer });
    expect(moveTask).not.toHaveBeenCalled();
  });

  it.each(['readOnly', 'allowed'] as const)('disables dragging for denied %s', (key) => {
    context[key] = key === 'readOnly';
    showBoard();
    expect(card('Task a')).toHaveAttribute('draggable', 'false');
  });
});
