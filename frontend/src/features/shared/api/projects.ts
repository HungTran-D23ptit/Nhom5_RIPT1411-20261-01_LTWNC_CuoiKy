import axios from 'utils/axios';
import { getDefaultPermissionsForRole } from 'constants/projectPermissions';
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
  permissions?: string[];
  roleName?: string;
  roleCode?: string;
  projectRoleId?: string | null;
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

export async function resolveProjectRole(projectId: string, signal?: AbortSignal): Promise<ResolvedRole> {
  try {
    const { data } = await axios.get<unknown>(`/api/projects/${projectId}/members/me`, { signal, skipToast: true });
    const payload = unwrapData(data);
    if (typeof payload === 'object' && payload !== null) {
      const record = payload as Record<string, unknown>;
      const role = record.role;
      if (isProjectRole(role)) {
        const permissions = Array.isArray(record.permissions)
          ? record.permissions.filter((item): item is string => typeof item === 'string')
          : getDefaultPermissionsForRole(role);
        return {
          role,
          permissions,
          roleName: typeof record.roleName === 'string' ? record.roleName : role,
          roleCode: typeof record.roleCode === 'string' ? record.roleCode : role,
          projectRoleId: typeof record.projectRoleId === 'string' ? record.projectRoleId : null,
          source: 'membership',
        };
      }
    }
  } catch {
  }

  const base = `/api/work/projects/${projectId}`;
  if ((await isOk(`${base}/progress`, signal)) === true) {
    return { role: 'OWNER', permissions: getDefaultPermissionsForRole('OWNER'), source: 'probe' };
  }
  if ((await isOk(`${base}/progress/me`, signal)) === true) {
    return { role: 'MEMBER', permissions: getDefaultPermissionsForRole('MEMBER'), source: 'probe' };
  }
  const listed = await isOk(`${base}/evidence`, signal, { limit: 1 });
  if (listed === true) {
    return { role: 'VIEWER', permissions: getDefaultPermissionsForRole('VIEWER'), source: 'probe' };
  }
  if (listed === 401 || listed === 0) throw new Error('Không thể xác định quyền truy cập dự án');
  return { role: null, permissions: [], source: 'probe' };
}
