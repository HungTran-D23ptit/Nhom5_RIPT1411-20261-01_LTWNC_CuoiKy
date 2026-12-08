import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { BoardColumn } from '../types';
import { DeleteColumnDialog } from './DeleteColumnDialog';

const source: BoardColumn = { id: 'old', title: 'Backlog', statusGroup: 'TODO', color: 'amber' };
const destination: BoardColumn = { id: 'target', title: 'Cần làm', statusGroup: 'TODO', color: 'amber' };
const other: BoardColumn = { id: 'done', title: 'Đã xong', statusGroup: 'DONE', color: 'emerald' };

describe('DeleteColumnDialog', () => {
  it('offers only destinations in the same group and requires confirmation', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue({ ok: true, moved: 3 });
    const close = vi.fn();
    render(<DeleteColumnDialog column={source} columns={[source, destination, other]} taskCount={3} disabled={false} onClose={close} onDelete={onDelete} />);
    const destinationTrigger = screen.getByLabelText('Cột đích');
    expect(destinationTrigger).toHaveTextContent('Cần làm');
    await user.click(destinationTrigger);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Cần làm']);
    await user.click(screen.getByRole('option', { name: 'Cần làm' }));
    const submit = screen.getByRole('button', { name: 'Chuyển và xóa' });
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole('checkbox'));
    expect(submit).toBeEnabled();
    await user.click(submit);
    expect(onDelete).toHaveBeenCalledWith('old', 'target', expect.any(Function));
    expect(close).toHaveBeenCalledOnce();
  });

  it('shows move progress and prevents dismissal while processing', async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    let complete!: (result: { ok: true; moved: number }) => void;
    const onDelete = vi.fn((_id, _targetId, report: (completed: number, total: number) => void) => {
      report(1, 3);
      return new Promise<{ ok: true; moved: number }>((resolve) => { complete = resolve; });
    });
    render(<DeleteColumnDialog column={source} columns={[source, destination]} taskCount={3} disabled={false} onClose={close} onDelete={onDelete} />);
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Chuyển và xóa' }));
    expect(screen.getByRole('status')).toHaveTextContent('Đang chuyển 1/3 công việc');
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(close).not.toHaveBeenCalled();
    await act(async () => { complete({ ok: true, moved: 3 }); });
    expect(close).toHaveBeenCalledOnce();
  });

  it('requires a new confirmation when the number of tasks changes', async () => {
    const user = userEvent.setup();
    const props = { column: source, columns: [source, destination], disabled: false, onClose: vi.fn(), onDelete: vi.fn() };
    const { rerender } = render(<DeleteColumnDialog {...props} taskCount={3} />);
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: 'Chuyển và xóa' })).toBeEnabled();
    rerender(<DeleteColumnDialog {...props} taskCount={4} />);
    expect(screen.getByRole('button', { name: 'Chuyển và xóa' })).toBeDisabled();
  });
});
