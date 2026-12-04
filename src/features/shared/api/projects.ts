import axios from 'utils/axios';
import { getErrorStatus, unwrapData } from '../types/api';
import { isMyProjects, isProjectRole, type MyProjects, type ProjectRole } from '../types/project';

export async function fetchMyProjects(signal?: AbortSignal): Promise<MyProjects> {
  const { data } = await axios.get<unknown>('/api/workspaces/projects/mine', { signal, skipToast: true });
  const payload = unwrapData(data);
  if (!isMyProjects(payload)) throw new Error('Phản hồi danh sách dự án không hợp lệ');
  return payload;
}

export type RoleSource = 'membership' | 'probe';

export interface ResolvedRole {
  role: ProjectRole | null;
  source: RoleSource;
}

const isOk = async (url: string, signal?: AbortSignal, params?: Record<string, unknown>): Promise<boolean | number> => {
  try {
    await axios.get(url, { signal, params, skipToast: true });
    return true;
  } catch (error) {
    return getErrorStatus(error) ?? 0;
  }
};

/**
 * The gateway does not proxy workspace `/projects/:id/members/me`, so we try it first and fall back to probing
 * board-service endpoints whose `@ProjectRoles` guard encodes the role:
 * `progress` (OWNER), `progress/me` (OWNER|MEMBER), `evidence` (any member).
 */
export async function resolveProjectRole(projectId: string, signal?: AbortSignal): Promise<ResolvedRole> {
  try {
    const { data } = await axios.get<unknown>(`/api/projects/${projectId}/members/me`, { signal, skipToast: true });
    const payload = unwrapData(data);
    const role = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>).role : undefined;
    if (isProjectRole(role)) return { role, source: 'membership' };
  } catch {
    // fall through to probing
  }

  const base = `/api/work/projects/${projectId}`;
  if ((await isOk(`${base}/progress`, signal)) === true) return { role: 'OWNER', source: 'probe' };
  if ((await isOk(`${base}/progress/me`, signal)) === true) return { role: 'MEMBER', source: 'probe' };
  const listed = await isOk(`${base}/evidence`, signal, { limit: 1 });
  if (listed === true) return { role: 'VIEWER', source: 'probe' };
  if (listed === 401 || listed === 0) throw new Error('Không thể xác định quyền truy cập dự án');
  return { role: null, source: 'probe' };
}
