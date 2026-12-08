import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchUserDirectory } from 'src/features/shared/api/users';
import type { ProjectRole } from 'src/features/shared/types/project';
import { getDefaultPermissionsForRole } from 'constants/projectPermissions';
import { shortUserId } from './utils';
import { listRequirementOptions, listTaskOptions } from './api';
import type { RequirementOption, TaskOption } from './types';

export interface EvidenceProjectValue {
  projectId: string;
  role: ProjectRole | null;
  permissions: string[];
  userId: string | null;
  /** True when the role was guessed from endpoint probing (gateway has no membership route). */
  roleIsProbed: boolean;
  tasks: TaskOption[];
  requirements: RequirementOption[];
  taskLabel: (id: string | null | undefined) => string;
  requirementLabel: (id: string) => string;
  /** Display name for a user id (Người nộp, lịch sử…). */
  userLabel: (id: string | null | undefined) => string;
}

const EvidenceProjectContext = createContext<EvidenceProjectValue | null>(null);

export function useEvidenceProject(): EvidenceProjectValue {
  const value = useContext(EvidenceProjectContext);
  if (!value) throw new Error('useEvidenceProject must be used inside <EvidenceProjectProvider>');
  return value;
}

export interface EvidenceProjectProviderProps {
  projectId: string;
  role: ProjectRole | null;
  permissions?: string[];
  userId: string | null;
  currentUserName?: string | null;
  roleIsProbed?: boolean;
  children: ReactNode;
}

export function EvidenceProjectProvider({
  projectId,
  role,
  permissions,
  userId,
  currentUserName = null,
  roleIsProbed = false,
  children,
}: EvidenceProjectProviderProps) {
  const [tasks, setTasks] = useState<TaskOption[]>([]);
  const [requirements, setRequirements] = useState<RequirementOption[]>([]);
  const [names, setNames] = useState<Map<string, string>>(() => new Map());

  useEffect(() => {
    const controller = new AbortController();
    listTaskOptions(projectId, controller.signal)
      .then((items) => !controller.signal.aborted && setTasks(items))
      .catch(() => !controller.signal.aborted && setTasks([]));
    listRequirementOptions(projectId, controller.signal)
      .then((items) => !controller.signal.aborted && setRequirements(items))
      .catch(() => !controller.signal.aborted && setRequirements([]));
    fetchUserDirectory(controller.signal)
      .then((directory) => !controller.signal.aborted && setNames(directory))
      .catch(() => !controller.signal.aborted && setNames(new Map()));
    return () => controller.abort();
  }, [projectId]);

  const value = useMemo<EvidenceProjectValue>(() => {
    const taskMap = new Map(tasks.map((t) => [t.id, t]));
    const reqMap = new Map(requirements.map((r) => [r.id, r]));
    const resolvedPermissions = permissions ?? getDefaultPermissionsForRole(role);
    return {
      projectId,
      role,
      permissions: resolvedPermissions,
      userId,
      roleIsProbed,
      tasks,
      requirements,
      taskLabel: (id) => {
        if (!id) return '—';
        const task = taskMap.get(id);
        if (!task) return `Task #${id.slice(-6)}`;
        return [task.code, task.title].filter(Boolean).join(' · ') || `Task #${id.slice(-6)}`;
      },
      requirementLabel: (id) => {
        const req = reqMap.get(id);
        return req ? `${req.code} · ${req.title}` : `REQ #${id.slice(-6)}`;
      },
      userLabel: (id) => {
        if (!id) return '—';
        if (userId && id === userId) return currentUserName?.trim() || 'Bạn';
        return names.get(id) || shortUserId(id);
      },
    };
  }, [projectId, role, permissions, userId, currentUserName, roleIsProbed, tasks, requirements, names]);

  return <EvidenceProjectContext value={value}>{children}</EvidenceProjectContext>;
}
