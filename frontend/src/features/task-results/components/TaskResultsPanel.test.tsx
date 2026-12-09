import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as evidenceApi from 'src/features/evidence/api';
import * as projectsApi from 'src/features/shared/api/projects';
import { clearProjectRoleCache } from 'src/features/shared/hooks/useProjectRole';
import { MEMBER_ID, OWNER_ID, PROJECT_ID, makeEvidence, page } from 'src/test/evidenceFixtures';
import * as api from '../api';
import type { TaskResult } from '../types';
import { RESULT_REVIEW_DISCLAIMER } from '../utils';
import { TaskResultsPanel } from './TaskResultsPanel';

vi.mock('../api', () => ({
  getProjectPolicy: vi.fn(),
  listTaskResults: vi.fn(),
  submitTaskResult: vi.fn(),
  reviewTaskResult: vi.fn(),
}));
vi.mock('src/features/evidence/api', () => ({
  listEvidence: vi.fn(),
  compactParams: (params: object) =>
    Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')),
}));
vi.mock('src/features/shared/api/projects', () => ({
  fetchMyProjects: vi.fn(),
  resolveProjectRole: vi.fn(),
}));
vi.mock('app/contexts/auth/context', () => ({
  useAuthContext: () => ({
    user: { id: MEMBER_ID, name: 'Thành viên PTIT', email: 'member@ptit.edu.vn' },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mockedApi = vi.mocked(api);
const mockedEvidence = vi.mocked(evidenceApi);
const mockedProjects = vi.mocked(projectsApi);

const TASK_ID = '665f00000000000000task01';

function makeResult(overrides: Partial<TaskResult> = {}): TaskResult {
  return {
    id: '665f00000000000000res001',
    projectId: PROJECT_ID,
    taskId: TASK_ID,
    attempt: 1,
    summary: 'Đã xong API đăng nhập',
    links: ['https://github.com/org/repo/pull/1'],
    evidence: [],
    evidencePolicy: 'OPTIONAL',
    submittedBy: MEMBER_ID,
    status: 'PENDING',
    review: null,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

function renderPanel(
  role: 'OWNER' | 'MEMBER' | 'VIEWER' = 'MEMBER',
  userId = MEMBER_ID,
  blocked = false,
  permissions?: string[],
) {
  mockedProjects.fetchMyProjects.mockResolvedValue({ userId, projectIds: [PROJECT_ID] });
  mockedProjects.resolveProjectRole.mockResolvedValue({ role, ...(permissions ? { permissions } : {}), source: 'membership' });
  return render(<TaskResultsPanel projectId={PROJECT_ID} taskId={TASK_ID} blocked={blocked} />);
}

describe('TaskResultsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearProjectRoleCache();
    mockedApi.getProjectPolicy.mockResolvedValue({
      mode: 'OPTIONAL',
      requireOwnerApproval: true,
      allowSelfApproval: false,
    });
    mockedEvidence.listEvidence.mockResolvedValue(page([makeEvidence({ id: 'e00000000000000000000001', taskId: TASK_ID })]));
    mockedApi.listTaskResults.mockResolvedValue(page([]));
  });

  it('shows policy notice, empty history, and lets a member submit a result with evidence', async () => {
    const user = userEvent.setup();
    const created = makeResult({ id: '665f00000000000000res002', attempt: 1 });
    mockedApi.submitTaskResult.mockResolvedValue(created);
    mockedApi.listTaskResults
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(page([created]));

    renderPanel('MEMBER', MEMBER_ID);

    expect(await screen.findByText(/Chính sách minh chứng khi nộp kết quả/)).toBeInTheDocument();
    expect(screen.getByText('Chưa có lần nộp kết quả nào.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Tóm tắt kết quả/), 'Hoàn thành API');
    await user.click(await screen.findByRole('checkbox', { name: /Biên bản họp sprint 3/ }));
    await user.click(screen.getByRole('button', { name: 'Nộp kết quả' }));

    await waitFor(() =>
      expect(mockedApi.submitTaskResult).toHaveBeenCalledWith(PROJECT_ID, TASK_ID, {
        summary: 'Hoàn thành API',
        links: undefined,
        evidenceIds: ['e00000000000000000000001'],
      }),
    );
  });

  it('requires a reason before OWNER can request changes, and hides review for own submission', async () => {
    const user = userEvent.setup();
    const pending = makeResult({ submittedBy: MEMBER_ID });
    mockedApi.listTaskResults.mockResolvedValue(page([pending]));
    mockedApi.reviewTaskResult.mockResolvedValue(
      makeResult({
        status: 'CHANGES_REQUESTED',
        review: {
          decision: 'CHANGES_REQUESTED',
          reason: 'Thiếu ảnh',
          reviewedBy: OWNER_ID,
          reviewedAt: '2026-12-02T08:00:00.000Z',
        },
      }),
    );

    const { unmount } = renderPanel('OWNER', OWNER_ID);
    expect(await screen.findByText(new RegExp(RESULT_REVIEW_DISCLAIMER))).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Yêu cầu chỉnh sửa' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nêu lý do yêu cầu chỉnh sửa');
    expect(mockedApi.reviewTaskResult).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Lý do \/ nhận xét/), 'Thiếu ảnh');
    await user.click(screen.getByRole('button', { name: 'Yêu cầu chỉnh sửa' }));
    await waitFor(() =>
      expect(mockedApi.reviewTaskResult).toHaveBeenCalledWith(PROJECT_ID, TASK_ID, pending.id, {
        decision: 'CHANGES_REQUESTED',
        reason: 'Thiếu ảnh',
      }),
    );
    unmount();
    clearProjectRoleCache();

    mockedApi.listTaskResults.mockResolvedValue(page([makeResult({ submittedBy: OWNER_ID })]));
    renderPanel('OWNER', OWNER_ID);
    expect(await screen.findByText(/Bạn không thể tự duyệt kết quả của mình/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Duyệt Done' })).not.toBeInTheDocument();
  });

  it('locks submission for viewers and when a pending result already exists', async () => {
    mockedApi.listTaskResults.mockResolvedValue(page([]));
    const { unmount } = renderPanel('VIEWER', 'viewer-1');
    expect(await screen.findByText('Chưa có lần nộp kết quả nào.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nộp kết quả' })).not.toBeInTheDocument();
    unmount();
    clearProjectRoleCache();

    mockedApi.listTaskResults.mockResolvedValue(page([makeResult()]));
    renderPanel('MEMBER', MEMBER_ID);
    const form = await screen.findByRole('form', { name: 'Nộp kết quả task' });
    expect(within(form).getByText(/Đang có kết quả chờ duyệt/)).toBeInTheDocument();
    expect(within(form).getByRole('button', { name: 'Nộp kết quả' })).toBeDisabled();
  });

  it('keeps an existing pending result visible and locks submission and approval while a prerequisite is unfinished', async () => {
    mockedApi.listTaskResults.mockResolvedValue(page([makeResult()]));
    renderPanel('OWNER', OWNER_ID, true);
    expect(await screen.findByRole('button', { name: 'Duyệt Done' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Nộp kết quả' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Yêu cầu chỉnh sửa' })).toBeEnabled();
    expect(screen.getByText('Đã xong API đăng nhập')).toBeInTheDocument();
    expect(screen.getAllByText('Công việc còn tiền đề chưa hoàn thành.')).toHaveLength(2);
  });

  it('allows OWNER self-review when allowSelfApproval is enabled and lets a member with result.review review OWNER submission', async () => {
    const user = userEvent.setup();
    const ownSubmission = makeResult({ submittedBy: OWNER_ID });
    mockedApi.listTaskResults.mockResolvedValue(page([ownSubmission]));
    mockedApi.getProjectPolicy.mockResolvedValue({
      mode: 'OPTIONAL',
      requireOwnerApproval: true,
      allowSelfApproval: true,
    });
    mockedApi.reviewTaskResult.mockResolvedValue(
      makeResult({
        submittedBy: OWNER_ID,
        status: 'APPROVED',
        review: {
          decision: 'APPROVED',
          reason: null,
          reviewedBy: OWNER_ID,
          reviewedAt: '2026-12-02T08:00:00.000Z',
        },
      }),
    );

    const { unmount } = renderPanel('OWNER', OWNER_ID);
    const approveBtn = await screen.findByRole('button', { name: 'Duyệt Done' });
    await user.click(approveBtn);
    await waitFor(() =>
      expect(mockedApi.reviewTaskResult).toHaveBeenCalledWith(PROJECT_ID, TASK_ID, ownSubmission.id, {
        decision: 'APPROVED',
        reason: undefined,
      }),
    );
    unmount();
    clearProjectRoleCache();

    mockedApi.getProjectPolicy.mockResolvedValue({
      mode: 'OPTIONAL',
      requireOwnerApproval: true,
      allowSelfApproval: false,
    });
    renderPanel('MEMBER', MEMBER_ID, false, ['result.submit', 'result.review']);
    expect(await screen.findByRole('button', { name: 'Duyệt Done' })).toBeEnabled();
  });
});
