import { useCallback, useEffect, useState } from 'react';
import { checkProjectPermission, getDefaultPermissionsForRole } from 'constants/projectPermissions';
import { fetchMyProjects, resolveProjectRole, type RoleSource } from '../api/projects';
import { getErrorMessage, isAbortError } from '../types/api';
import type { ProjectRole } from '../types/project';

export interface ProjectRoleState {
  role: ProjectRole | null;
  permissions: string[];
  roleName: string | null;
  userId: string | null;
  isLoading: boolean;
  error: string | null;
  source: RoleSource | null;
  isOwner: boolean;
  canWrite: boolean;
  hasPermission: (required: string | readonly string[], mode?: 'any' | 'all') => boolean;
}

interface CacheEntry {
  role: ProjectRole | null;
  permissions: string[];
  roleName: string | null;
  userId: string;
  source: RoleSource;
}

const cache = new Map<string, CacheEntry>();

export function clearProjectRoleCache(): void {
  cache.clear();
}

export function useProjectRole(projectId: string | undefined): ProjectRoleState {
  const cached = projectId ? cache.get(projectId) : undefined;
  const [state, setState] = useState<Omit<ProjectRoleState, 'isOwner' | 'canWrite' | 'hasPermission'>>({
    role: cached?.role ?? null,
    permissions: cached?.permissions ?? [],
    roleName: cached?.roleName ?? null,
    userId: cached?.userId ?? null,
    source: cached?.source ?? null,
    isLoading: !cached && Boolean(projectId),
    error: null,
  });

  useEffect(() => {
    if (!projectId) {
      setState({ role: null, permissions: [], roleName: null, userId: null, source: null, isLoading: false, error: null });
      return undefined;
    }
    const hit = cache.get(projectId);
    if (hit) {
      setState({ ...hit, isLoading: false, error: null });
      return undefined;
    }
    const controller = new AbortController();
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    Promise.all([fetchMyProjects(controller.signal), resolveProjectRole(projectId, controller.signal)])
      .then(([mine, resolved]) => {
        if (controller.signal.aborted) return;
        const role = mine.projectIds.includes(projectId) || resolved.role ? resolved.role : null;
        const permissions = role
          ? (resolved.permissions ?? getDefaultPermissionsForRole(role))
          : [];
        const entry: CacheEntry = {
          role,
          permissions,
          roleName: resolved.roleName ?? role,
          userId: mine.userId,
          source: resolved.source,
        };
        cache.set(projectId, entry);
        setState({ ...entry, isLoading: false, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        setState({
          role: null,
          permissions: [],
          roleName: null,
          userId: null,
          source: null,
          isLoading: false,
          error: getErrorMessage(error),
        });
      });
    return () => controller.abort();
  }, [projectId]);

  const hasPermission = useCallback(
    (required: string | readonly string[], mode: 'any' | 'all' = 'any') =>
      checkProjectPermission(state.permissions, required, mode),
    [state.permissions],
  );

  return {
    ...state,
    isOwner: state.role === 'OWNER',
    canWrite: state.role === 'OWNER' || state.role === 'MEMBER',
    hasPermission,
  };
}
