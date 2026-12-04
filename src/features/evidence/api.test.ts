import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'utils/axios';
import { compactParams, downloadEvidenceFile, listEvidence, submitEvidence, updateEvidence } from './api';

vi.mock('utils/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
const mocked = { get: vi.mocked(axios.get), post: vi.mocked(axios.post), patch: vi.mocked(axios.patch) };

describe('evidence api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocked.post.mockResolvedValue({ data: { id: 'e1' } });
    mocked.patch.mockResolvedValue({ data: { id: 'e1' } });
  });

  it('drops empty filters so the BE validation pipe never sees blank enums', async () => {
    mocked.get.mockResolvedValue({ data: { items: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } } });
    await listEvidence('p 1', { page: 1, limit: 20, status: undefined, taskId: '' } as never);
    expect(mocked.get).toHaveBeenCalledWith('/api/work/projects/p%201/evidence', expect.objectContaining({ params: { page: 1, limit: 20 } }));
    expect(compactParams({ a: '', b: null, c: 0, d: 'x' })).toEqual({ c: 0, d: 'x' });
  });

  it('sends files as multipart with comma-joined requirementIds', async () => {
    const file = new File(['x'], 'a.pdf', { type: 'application/pdf' });
    await submitEvidence('p1', { kind: 'FILE', title: 'T', file, taskId: 't1', requirementIds: ['r1', 'r2'] });
    const [url, body] = mocked.post.mock.calls[0] ?? [];
    expect(url).toBe('/api/work/projects/p1/evidence');
    expect(body).toBeInstanceOf(FormData);
    const form = body as FormData;
    expect(form.get('requirementIds')).toBe('r1,r2');
    expect(form.get('taskId')).toBe('t1');
    expect(form.get('file')).toBe(file);
  });

  it('sends links as JSON to /evidence/link with requirementIds as an array', async () => {
    await submitEvidence('p1', { kind: 'LINK', title: 'T', url: 'https://a.com', requirementIds: ['r1'] });
    expect(mocked.post).toHaveBeenCalledWith(
      '/api/work/projects/p1/evidence/link',
      { title: 'T', url: 'https://a.com', requirementIds: ['r1'] },
      { skipToast: true },
    );
  });

  it('uses JSON for metadata-only edits and multipart when a new file is attached', async () => {
    await updateEvidence('p1', 'e1', { title: 'New' });
    expect(mocked.patch.mock.calls[0]?.[1]).toEqual({ title: 'New' });
    await updateEvidence('p1', 'e1', { file: new File(['x'], 'b.png', { type: 'image/png' }) });
    expect(mocked.patch.mock.calls[1]?.[1]).toBeInstanceOf(FormData);
  });

  it('turns a JSON error blob from the file endpoint into the BE error body', async () => {
    const blob = new Blob([JSON.stringify({ statusCode: 404, message: 'Evidence file not found' })]);
    mocked.get.mockRejectedValue(blob);
    await expect(downloadEvidenceFile('p1', { id: 'e1', originalName: 'a.pdf' })).rejects.toEqual({
      statusCode: 404,
      message: 'Evidence file not found',
    });
  });
});
