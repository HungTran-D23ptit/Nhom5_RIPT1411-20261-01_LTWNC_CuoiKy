import { act, fireEvent, render, screen } from '@testing-library/react';
import type { AxiosResponse } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { getProjectLabelsApi } from 'api/board.api';
import { ProjectLabelsPanel } from './ProjectLabelsPanel';
import { useProjectLabels } from './useProjectLabels';

vi.mock('api/board.api', () => ({ getProjectLabelsApi: vi.fn() }));

const row = (id: string, name: string) => ({ id, name, color: '#123456' });
const page = (items: ReturnType<typeof row>[], totalPages = 1) =>
  ({ data: { success: true, data: { items, meta: { totalPages } } } }) as AxiosResponse;

describe('Project labels', () => {
  it('keeps the name and color when the API detects a concurrent duplicate', async () => {
    const project = {
      activeProjectId: 'one', labels: [row('label', 'Tài liệu')], labelsStatus: 'ready',
      canManageLabels: true, refreshLabels: vi.fn(),
      saveLabel: vi.fn().mockRejectedValue({ status: 409, detail: { code: 'LABEL_NAME_CONFLICT' } }),
    };
    render(<ProjectLabelsPanel project={project} />);
    const name = screen.getByRole('textbox', { name: 'Tên nhãn' });
    const color = screen.getByLabelText('Màu nhãn');
    fireEvent.change(name, { target: { value: '  TÀI   LIỆU  '.normalize('NFD') } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo nhãn' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Tên nhãn đã tồn tại trong dự án.');
    expect(project.saveLabel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sửa nhãn Tài liệu' }));
    fireEvent.change(name, { target: { value: '  Kế hoạch  ' } });
    fireEvent.change(color, { target: { value: '#223344' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nhãn' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Tên nhãn đã tồn tại trong dự án.');
    expect(project.saveLabel).toHaveBeenCalledWith('label', { name: 'Kế hoạch', color: '#223344' });
    expect(name).toHaveFocus();
    expect(name).toHaveValue('  Kế hoạch  ');
    expect(color).toHaveValue('#223344');
  });

  it('loads all catalog pages and ignores an earlier project response after switching', async () => {
    let resolveOld!: (response: AxiosResponse) => void;
    vi.mocked(getProjectLabelsApi).mockImplementation((projectId, config) => {
      if (projectId === 'old') return new Promise((resolve) => { resolveOld = resolve; });
      return Promise.resolve(config?.params?.page === 1 ? page([row('one', 'Nhãn đầu')], 2) : page([row('two', 'Nhãn sau')], 2));
    });
    function Catalog({ projectId }: { projectId: string }) {
      const catalog = useProjectLabels(projectId, 'viewer');
      return <ProjectLabelsPanel project={{ activeProjectId: projectId, ...catalog }} />;
    }
    const screenRoot = render(<Catalog projectId="old" />);
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải nhãn');
    const signal = vi.mocked(getProjectLabelsApi).mock.calls.find(([id]) => id === 'old')?.[1]?.signal;
    screenRoot.rerender(<Catalog projectId="new" />);
    expect(await screen.findByText('Nhãn sau')).toBeInTheDocument();
    expect(screen.getByText('Nhãn đầu')).toBeInTheDocument();
    expect(signal?.aborted).toBe(true);
    await act(async () => { resolveOld(page([row('old', 'Nhãn dự án cũ')])); });
    expect(screen.queryByText('Nhãn dự án cũ')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tạo nhãn' })).not.toBeInTheDocument();
  });
});
