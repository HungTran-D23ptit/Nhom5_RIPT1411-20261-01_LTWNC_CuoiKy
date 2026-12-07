import { useCallback, useEffect, useMemo, useState } from 'react';
import { getMyProjectMembershipApi } from 'api/workspace.api';
import { unwrapData } from 'src/features/shared/types/api';
import { isProjectRole } from 'src/features/shared/types/project';

export function useKanbanPermissions(projectId, userId, projectStatus, routeScope) {
  const [revision, setRevision] = useState(0);
  const [access, setAccess] = useState(null);
  const reloadAccess = useCallback(() => setRevision((value) => value + 1), []);
  const scope = useMemo(() => ({ projectId, userId, projectStatus, routeScope, revision }),
    [projectId, userId, projectStatus, routeScope, revision]);

  useEffect(() => {
    const { projectId, userId } = scope;
    if (!projectId || !userId) return;
    const controller = new AbortController();
    getMyProjectMembershipApi(projectId, {
      params: { includeProjectStatus: true, requireExistingProject: true },
      signal: controller.signal,
      skipToast: true,
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      const membership = unwrapData(data);
      if (!isProjectRole(membership?.role)) throw new Error('Phản hồi quyền dự án không hợp lệ');
      setAccess({ scope, membership });
    }).catch((error) => {
      if (!controller.signal.aborted) setAccess({ scope, error });
    });
    return () => controller.abort();
  }, [scope]);

  const currentAccess = access?.scope === scope ? access : null;
  const membership = currentAccess?.membership;
  const accessStatus = membership ? 'ready' : currentAccess ? 'error' : 'loading';
  const isReadOnly = Boolean(
    (projectStatus && projectStatus !== 'ACTIVE') ||
    (membership?.projectStatus && membership.projectStatus !== 'ACTIVE'),
  );
  const isOwner = membership?.role === 'OWNER';
  const canContribute = !isReadOnly && (isOwner || membership?.role === 'MEMBER');
  const hasPermission = (permission) => isOwner || !membership?.permissions?.length || membership.permissions.includes(permission);
  const canWriteTasks = canContribute && hasPermission('task.update');
  const canCreateTasks = canContribute && hasPermission('task.create');
  const canCommentTasks = canContribute && hasPermission('task.comment');
  const confirmedStatus = membership?.projectStatus === undefined ? projectStatus : membership.projectStatus;
  const projectIsActive = !isReadOnly && Boolean(membership) && confirmedStatus === 'ACTIVE';
  const canChangeTaskLifecycle = projectIsActive && isOwner;
  const canDeleteTasks = canChangeTaskLifecycle && hasPermission('task.delete');
  const canReopenTasks = canChangeTaskLifecycle && hasPermission('task.reopen');
  const canManageColumns = !isReadOnly && isOwner && hasPermission('kanban.manage');
  const canEditChecklist = projectIsActive && canContribute;
  const canManageLabels = projectIsActive && (isOwner || Boolean(membership.permissions?.includes('label.manage')));
  return {
    role: membership?.role, accessStatus, accessError: currentAccess?.error,
    isOwner, isReadOnly, projectIsActive, canWriteTasks, canCreateTasks, canCommentTasks,
    canDeleteTasks, canReopenTasks, canManageColumns, canEditChecklist, canManageLabels, reloadAccess,
  };
}
