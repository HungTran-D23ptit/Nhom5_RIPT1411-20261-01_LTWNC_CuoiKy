import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BoardColumn } from '../types';
import { KanbanColumnHeader } from './KanbanColumnHeader';

const col: BoardColumn = { id: 'uuid', title: 'Kiểm tra', statusGroup: 'REVIEW', color: 'purple' };
const props = {
  column: col, columns: [col], count: '1/12', disabled: false, canAddTask: false,
  onAddTask: vi.fn(), onCollapse: vi.fn(), onRename: vi.fn(), onMove: vi.fn(), onDelete: vi.fn(),
};

describe('Kanban column header', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }));
  afterEach(() => vi.unstubAllGlobals());

  it.each(['Member', 'Viewer'])('hides column management for %s', () => {
    render(<KanbanColumnHeader {...props} canManage={false} />);
    expect(screen.queryByRole('button', { name: 'Quản lý cột Kiểm tra' })).not.toBeInTheDocument();
    expect(screen.getByText('1/12')).toBeInTheDocument();
    expect(screen.getByText('Chờ duyệt')).toBeInTheDocument();
  });

  it('shows column management for an Owner', () => {
    render(<KanbanColumnHeader {...props} canManage />);
    expect(screen.getByRole('button', { name: 'Quản lý cột Kiểm tra' })).toBeEnabled();
  });
});
