import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RoleGate } from 'src/features/shared/components/RoleGate';
import { MEMBER_ID, OWNER_ID, PROJECT_ID, makeEvidence, renderInProject } from 'src/test/evidenceFixtures';
import * as api from '../api';
import { EvidenceDetailDrawer } from './EvidenceDetailDrawer';
import { REVIEW_DISCLAIMER, ReviewPanel } from './ReviewPanel';
import { SubmitEvidenceModal } from './SubmitEvidenceModal';

vi.mock('../api', () => ({
  listTaskOptions: vi.fn(() => Promise.resolve([{ id: 'task-1', code: 'T-1', title: 'Thiết kế', status: 'IN_PROGRESS' }])),
  listRequirementOptions: vi.fn(() => Promise.resolve([{ id: 'req-1', code: 'REQ-1', title: 'Đăng nhập', accepted: false }])),
  getEvidence: vi.fn(),
  submitEvidence: vi.fn(),
  reviewEvidence: vi.fn(),
  withdrawEvidence: vi.fn(),
  updateEvidence: vi.fn(),
  replaceEvidence: vi.fn(),
  downloadEvidenceFile: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const mockedApi = vi.mocked(api);

beforeEach(() => vi.clearAllMocks());

describe('RoleGate', () => {
  it('hides plain children and passes lock reason to render props', () => {
    render(
      <>
        <RoleGate role="VIEWER" allow={['OWNER']}>
          <span>secret</span>
        </RoleGate>
        <RoleGate role="MEMBER" allow={['OWNER', 'MEMBER']}>
          {({ allowed }) => <span>{allowed ? 'can write' : 'locked'}</span>}
        </RoleGate>
        <RoleGate role="VIEWER" allow={['OWNER']}>
          {({ reason }) => <span>{reason}</span>}
        </RoleGate>
      </>,
    );
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(screen.getByText('can write')).toBeInTheDocument();
    expect(screen.getByText('Chỉ Chủ dự án mới thực hiện được thao tác này')).toBeInTheDocument();
  });
});

describe('ReviewPanel', () => {
  it('states that approval does not complete the task and requires a comment for supplements', async () => {
    const user = userEvent.setup();
    const onReviewed = vi.fn();
    const reviewed = makeEvidence({ status: 'NEEDS_SUPPLEMENT', reviewComment: 'Thiếu ảnh' });
    mockedApi.reviewEvidence.mockResolvedValue(reviewed);
    render(<ReviewPanel projectId={PROJECT_ID} evidence={makeEvidence()} onReviewed={onReviewed} />);

    expect(screen.getByText(new RegExp(REVIEW_DISCLAIMER))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Yêu cầu bổ sung' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng ghi rõ nội dung cần bổ sung');
    expect(mockedApi.reviewEvidence).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Nhận xét/), 'Thiếu ảnh');
    await user.click(screen.getByRole('button', { name: 'Yêu cầu bổ sung' }));
    await waitFor(() => expect(onReviewed).toHaveBeenCalledWith(reviewed));
    expect(mockedApi.reviewEvidence).toHaveBeenCalledWith(PROJECT_ID, makeEvidence().id, {
      decision: 'NEEDS_SUPPLEMENT',
      comment: 'Thiếu ảnh',
    });
  });
});

describe('SubmitEvidenceModal', () => {
  it('validates input, then submits a link linked to a task and requirement', async () => {
    const user = userEvent.setup();
    const onSubmitted = vi.fn();
    const created = makeEvidence({ id: 'new-evidence-1' });
    mockedApi.submitEvidence.mockResolvedValue(created);
    renderInProject(<SubmitEvidenceModal open onClose={vi.fn()} onSubmitted={onSubmitted} />);

    await user.click(screen.getByRole('button', { name: 'Nộp minh chứng' }));
    expect(await screen.findByText('Vui lòng nhập tiêu đề')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng chọn tệp minh chứng')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Tiêu đề/), 'Link báo cáo');
    await user.click(screen.getByRole('tab', { name: 'Dán liên kết' }));
    await user.type(screen.getByLabelText('Đường dẫn minh chứng'), 'https://drive.google.com/x');
    await user.click(screen.getByLabelText('Gắn với task'));
    await user.click(await screen.findByRole('option', { name: 'T-1 · Thiết kế' }));
    await user.click(screen.getByRole('checkbox', { name: /REQ-1/ }));
    await user.click(screen.getByRole('button', { name: 'Nộp minh chứng' }));

    await waitFor(() => expect(onSubmitted).toHaveBeenCalledWith(created));
    expect(mockedApi.submitEvidence).toHaveBeenCalledWith(PROJECT_ID, {
      kind: 'LINK',
      url: 'https://drive.google.com/x',
      title: 'Link báo cáo',
      description: undefined,
      taskId: 'task-1',
      requirementIds: ['req-1'],
    });
  });

  it('explains a policy rejection (409) from the BE', async () => {
    const user = userEvent.setup();
    mockedApi.submitEvidence.mockRejectedValue({ statusCode: 409, message: 'Evidence must be submitted before approval' });
    renderInProject(<SubmitEvidenceModal open onClose={vi.fn()} onSubmitted={vi.fn()} />);

    await user.type(screen.getByLabelText(/Tiêu đề/), 'Muộn');
    await user.upload(screen.getByLabelText('Tệp minh chứng'), new File(['%PDF'], 'a.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByRole('button', { name: 'Nộp minh chứng' }));

    expect(await screen.findByText(/Chính sách dự án yêu cầu nộp minh chứng trước khi task được duyệt/)).toBeInTheDocument();
  });
});

describe('EvidenceDetailDrawer', () => {
  it('shows the review panel only to the Owner', async () => {
    mockedApi.getEvidence.mockResolvedValue(makeEvidence());
    const { unmount } = renderInProject(
      <EvidenceDetailDrawer evidenceId="e1" onClose={vi.fn()} onOpen={vi.fn()} onChanged={vi.fn()} />,
      { role: 'OWNER', userId: OWNER_ID },
    );
    expect(await screen.findByRole('button', { name: 'Xác nhận minh chứng' })).toBeInTheDocument();
    unmount();

    renderInProject(<EvidenceDetailDrawer evidenceId="e1" onClose={vi.fn()} onOpen={vi.fn()} onChanged={vi.fn()} />, {
      role: 'MEMBER',
      userId: MEMBER_ID,
    });
    expect(await screen.findByRole('button', { name: 'Sửa' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Xác nhận minh chứng' })).not.toBeInTheDocument();
  });

  it('lets the creator withdraw after confirming', async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn();
    mockedApi.getEvidence.mockResolvedValue(makeEvidence());
    mockedApi.withdrawEvidence.mockResolvedValue(makeEvidence({ status: 'WITHDRAWN' }));
    renderInProject(<EvidenceDetailDrawer evidenceId={makeEvidence().id} onClose={vi.fn()} onOpen={vi.fn()} onChanged={onChanged} />);

    await user.click(await screen.findByRole('button', { name: 'Rút' }));
    await user.click(screen.getByRole('button', { name: 'Rút minh chứng' }));

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(mockedApi.withdrawEvidence).toHaveBeenCalledWith(PROJECT_ID, makeEvidence().id);
    expect(await screen.findByText('Đã rút')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
  });
});
