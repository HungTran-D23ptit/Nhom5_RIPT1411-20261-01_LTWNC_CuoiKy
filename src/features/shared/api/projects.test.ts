import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'utils/axios';
import { resolveProjectRole } from './projects';

vi.mock('utils/axios', () => ({ default: { get: vi.fn() } }));
const get = vi.mocked(axios.get);

/** Answer each URL suffix with a status; 200 resolves, anything else rejects like `utils/axios` does. */
function respond(statuses: Record<string, number>) {
  get.mockImplementation((...args: unknown[]) => {
    const url = typeof args[0] === 'string' ? args[0] : '';
    if (!url) return Promise.resolve({ data: null });
    const key = Object.keys(statuses).find((suffix) => url.endsWith(suffix));
    const status = key ? statuses[key] : 404;
    return status === 200
      ? Promise.resolve({ data: { role: 'MEMBER' } })
      : Promise.reject({ statusCode: status, message: `HTTP ${status}` });
  });
}

describe('resolveProjectRole', () => {
  beforeEach(() => get.mockReset());

  it('uses the membership endpoint when the gateway exposes it', async () => {
    respond({ '/members/me': 200 });
    await expect(resolveProjectRole('p1')).resolves.toMatchObject({ role: 'MEMBER', source: 'membership' });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ '/progress': 200 }, 'OWNER'],
    [{ '/progress': 403, '/progress/me': 200 }, 'MEMBER'],
    [{ '/progress': 403, '/progress/me': 403, '/evidence': 200 }, 'VIEWER'],
    [{ '/progress': 403, '/progress/me': 403, '/evidence': 403 }, null],
  ] as const)('falls back to probing board-service guards (%o → %s)', async (statuses, role) => {
    respond(statuses);
    await expect(resolveProjectRole('p1')).resolves.toMatchObject({ role, source: 'probe' });
  });

  it('fails loudly when the session is invalid instead of reporting "not a member"', async () => {
    respond({ '/progress': 401, '/progress/me': 401, '/evidence': 401 });
    await expect(resolveProjectRole('p1')).rejects.toThrow('Không thể xác định quyền truy cập dự án');
  });
});
