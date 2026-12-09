import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'utils/axios';
import {
  buildDocumentFormData,
  compactParams,
  deleteDocument,
  downloadDocumentFile,
  listDocuments,
  updateDocument,
  uploadDocument,
  createEvidenceFromDocument,
} from './api';

vi.mock('utils/axios', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
const mocked = {
  get: vi.mocked(axios.get),
  post: vi.mocked(axios.post),
  patch: vi.mocked(axios.patch),
  delete: vi.mocked(axios.delete),
};

describe('documents api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocked.post.mockResolvedValue({ data: { id: 'd1' } });
    mocked.patch.mockResolvedValue({ data: { id: 'd1' } });
    mocked.delete.mockResolvedValue({ status: 204 });
  });

  it('drops empty filters so the BE validation pipe never sees blanks', async () => {
    mocked.get.mockResolvedValue({ data: { items: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } } });
    await listDocuments('p 1', { page: 1, limit: 20, q: '', mimeType: undefined, tag: '' } as never);
    expect(mocked.get).toHaveBeenCalledWith(
      '/api/work/projects/p%201/documents',
      expect.objectContaining({ params: { page: 1, limit: 20 } }),
    );
    expect(compactParams({ a: '', b: null, c: 0, d: 'x' })).toEqual({ c: 0, d: 'x' });
  });

  it('uploads multipart with comma-joined tags', async () => {
    const file = new File(['x'], 'a.pdf', { type: 'application/pdf' });
    await uploadDocument('p1', { title: 'T', description: 'D', tags: ['a', 'b'], file });
    const [url, body] = mocked.post.mock.calls[0] ?? [];
    expect(url).toBe('/api/work/projects/p1/documents');
    expect(body).toBeInstanceOf(FormData);
    const form = body as FormData;
    expect(form.get('title')).toBe('T');
    expect(form.get('tags')).toBe('a,b');
    expect(form.get('file')).toBe(file);
  });

  it('patches multipart for metadata and optional file', async () => {
    await updateDocument('p1', 'd1', { title: 'New', tags: ['x'] });
    expect(mocked.patch.mock.calls[0]?.[1]).toBeInstanceOf(FormData);
    const form = mocked.patch.mock.calls[0]?.[1] as FormData;
    expect(form.get('title')).toBe('New');
    expect(form.get('tags')).toBe('x');
  });

  it('deletes with 204 and links a document as evidence via JSON', async () => {
    await deleteDocument('p1', 'd1');
    expect(mocked.delete).toHaveBeenCalledWith('/api/work/projects/p1/documents/d1', { skipToast: true });

    await createEvidenceFromDocument('p1', 'd1', { title: 'EV', taskId: 't1', requirementIds: ['r1'] });
    expect(mocked.post).toHaveBeenCalledWith(
      '/api/work/projects/p1/documents/d1/evidence',
      { title: 'EV', taskId: 't1', requirementIds: ['r1'] },
      { skipToast: true },
    );
  });

  it('turns a JSON error blob from the file endpoint into the BE error body', async () => {
    const blob = new Blob([JSON.stringify({ statusCode: 404, message: 'Document file not found' })]);
    mocked.get.mockRejectedValue(blob);
    await expect(downloadDocumentFile('p1', { id: 'd1', originalName: 'a.pdf' })).rejects.toEqual({
      statusCode: 404,
      message: 'Document file not found',
    });
  });

  it('buildDocumentFormData omits undefined fields', () => {
    const form = buildDocumentFormData({ title: 'T', file: new File(['x'], 'a.txt', { type: 'text/plain' }) });
    expect(form.get('title')).toBe('T');
    expect(form.get('description')).toBeNull();
  });
});
