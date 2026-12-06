import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { AxiosHeaders, type AxiosResponse } from 'axios';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assignProjectTaskApi, createProjectTaskApi, getProjectKanbanApi, getProjectLabelsApi, moveKanbanTaskApi,
} from 'api/board.api';
import { getMyProjectMembershipApi, getProjectMembersApi, getProjectsApi, getWorkspacesApi } from 'api/workspace.api';
import { ProjectProvider, useProject } from 'app/pages/projects/context/ProjectContext';

vi.mock('app/contexts/auth/context', () => ({
  useAuthContext: () => ({ user: { id: 'owner', name: 'Owner' }, isAuthenticated: true }),
}));
vi.mock('api/board.api', async (importOriginal) => ({
  ...await importOriginal<typeof import('api/board.api')>(),
  assignProjectTaskApi: vi.fn(),
  createProjectTaskApi: vi.fn(),
  getProjectKanbanApi: vi.fn(),
  getProjectLabelsApi: vi.fn(),
  moveKanbanTaskApi: vi.fn(),
}));
vi.mock('api/workspace.api', () => ({
  getMyProjectMembershipApi: vi.fn(),
  getProjectMembersApi: vi.fn(),
  getProjectsApi: vi.fn(),
  getWorkspacesApi: vi.fn(),
}));

const ok = <T,>(data: T): AxiosResponse<T> => ({
  data, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() },
});

const task = { id: 'new-task', version: 1, columnId: 'todo', assigneeId: null };
const issue = {
  title: 'Kiểm tra tạo thẻ', columnId: 'backlog', startDate: '2026-12-06', dueDate: '2026-12-13',
};

function wrapper({ children }: { children: ReactNode }) {
  return <MemoryRouter initialEntries={['/projects/pid/kanban']}><ProjectProvider>{children}</ProjectProvider></MemoryRouter>;
}

function renderProject() {
  return renderHook(useProject as () => {
    canCreateTasks: boolean;
    columns: { id: string }[];
    createIssue: (input: Omit<typeof issue, 'startDate'> & { startDate?: string }) => Promise<unknown>;
  }, { wrapper });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getWorkspacesApi).mockResolvedValue(ok([]));
  vi.mocked(getProjectsApi).mockResolvedValue(ok([{ _id: 'pid', status: 'ACTIVE' }]));
  vi.mocked(getProjectMembersApi).mockResolvedValue(ok({ members: [] }));
  vi.mocked(getProjectLabelsApi).mockResolvedValue(ok([]));
  vi.mocked(getMyProjectMembershipApi).mockResolvedValue(ok({ role: 'OWNER', projectStatus: 'ACTIVE' }));
  vi.mocked(getProjectKanbanApi).mockResolvedValue(ok({
    boardVersion: 1,
    unmappedTaskCount: 0,
    columns: [
      { id: 'todo', name: 'To Do', statusGroup: 'TODO', taskCount: 0, cards: [] },
      { id: 'backlog', name: 'Backlog', statusGroup: 'TODO', taskCount: 0, cards: [] },
    ],
  }));
});

describe('creating a task from Kanban', () => {
  it('requires an explicit due date and uses the Vietnam calendar day for the default start date', async () => {
    const draft = { ...issue, startDate: undefined };
    const { result } = renderProject();
    await waitFor(() => expect(result.current.canCreateTasks).toBe(true));

    await act(async () => {
      await expect(result.current.createIssue({ ...draft, dueDate: '' })).resolves.toBeNull();
    });
    expect(createProjectTaskApi).not.toHaveBeenCalled();

    vi.setSystemTime(new Date('2026-12-06T17:05:00Z'));
    vi.mocked(createProjectTaskApi).mockResolvedValue(ok({ ...task, assigneeId: 'owner', columnId: 'backlog' }));
    try {
      await act(async () => { await result.current.createIssue({ ...draft, dueDate: '2026-12-08' }); });
      expect(vi.mocked(createProjectTaskApi).mock.calls[0]?.[1]).toMatchObject({
        startDate: '2026-12-07', dueDate: '2026-12-08',
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('omits assigneeId from POST, assigns an unassigned task, then moves it with the new version', async () => {
    vi.mocked(createProjectTaskApi).mockResolvedValue(ok(task));
    vi.mocked(assignProjectTaskApi).mockResolvedValue(ok({ ...task, assigneeId: 'owner', version: 2 }));
    vi.mocked(moveKanbanTaskApi).mockResolvedValue(ok({ ...task, assigneeId: 'owner', version: 3, columnId: 'backlog' }));
    const { result } = renderProject();
    await waitFor(() => {
      expect(result.current.canCreateTasks).toBe(true);
      expect(result.current.columns).toHaveLength(2);
    });

    await act(async () => {
      await expect(result.current.createIssue(issue)).resolves.toMatchObject({ id: 'new-task', columnId: 'backlog' });
    });

    const payload = vi.mocked(createProjectTaskApi).mock.calls[0]?.[1];
    expect(payload).toMatchObject({ title: issue.title, startDate: issue.startDate, dueDate: issue.dueDate });
    expect(payload).not.toHaveProperty('assigneeId');
    expect(assignProjectTaskApi).toHaveBeenCalledWith('pid', 'new-task', { assigneeId: 'owner', version: 1 });
    expect(moveKanbanTaskApi).toHaveBeenCalledWith('pid', 'new-task', { targetColumnId: 'backlog', beforeTaskId: null, version: 2 });
  });

  it('moves directly when the API has already assigned the task to the creator', async () => {
    vi.mocked(createProjectTaskApi).mockResolvedValue(ok({ success: true, data: { ...task, assigneeId: 'owner' } }));
    vi.mocked(moveKanbanTaskApi).mockResolvedValue(ok({ ...task, version: 2, columnId: 'backlog' }));
    const { result } = renderProject();
    await waitFor(() => {
      expect(result.current.canCreateTasks).toBe(true);
      expect(result.current.columns).toHaveLength(2);
    });
    await act(async () => { await result.current.createIssue(issue); });

    expect(assignProjectTaskApi).not.toHaveBeenCalled();
    expect(moveKanbanTaskApi).toHaveBeenCalledWith('pid', 'new-task', { targetColumnId: 'backlog', beforeTaskId: null, version: 1 });
  });
});
