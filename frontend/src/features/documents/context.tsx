import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { listRequirementOptions, listTaskOptions } from 'src/features/evidence/api';
import type { RequirementOption, TaskOption } from 'src/features/evidence/types';
import { fetchUserDirectory } from 'src/features/shared/api/users';
import type { ProjectRole } from 'src/features/shared/types/project';
import { getDefaultPermissionsForRole } from 'constants/projectPermissions';
import { shortUserId } from './utils';

export interface DocumentsProjectValue {
  projectId: string;
  role: ProjectRole | null;
  permissions: string[];
  userId: string | null;
  roleIsProbed: boolean;
  tasks: TaskOption[];
  requirements: RequirementOption[];
  taskLabel: (id: string | null | undefined) => string;
  requirementLabel: (id: string) => string;
  userLabel: (id: string | null | undefined) => string;
}

const DocumentsProjectContext = createContext<DocumentsProjectValue | null>(null);

export function useDocumentsProject(): DocumentsProjectValue {
  const value = useContext(DocumentsProjectContext);
  if (!value) throw new Error('useDocumentsProject must be used inside <DocumentsProjectProvider>');
  return value;
}

export interface DocumentsProjectProviderProps {
  projectId: string;
  role: ProjectRole | null;
  permissions?: string[];
  userId: string | null;
  currentUserName?: string | null;
  roleIsProbed?: boolean;
  children: ReactNode;
}

export function DocumentsProjectProvider({
  projectId,
  role,
  permissions,
  userId,
  currentUserName = null,
  roleIsProbed = false,
  children,
}: DocumentsProjectProviderProps) {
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

  const value = useMemo<DocumentsProjectValue>(() => {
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

  return <DocumentsProjectContext value={value}>{children}</DocumentsProjectContext>;
}
