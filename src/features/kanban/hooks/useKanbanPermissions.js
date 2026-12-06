import { useCallback, useEffect, useState } from 'react';
import { getMyProjectMembershipApi } from 'api/workspace.api';
import { unwrapData } from 'src/features/shared/types/api';

export function useKanbanPermissions(projectId, userId, projectStatus) {
  const [revision, setRevision] = useState(0);
  const [access, setAccess] = useState(null);
  const reloadAccess = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (!projectId || !userId) return;
    const controller = new AbortController();
    const request = { projectId, userId, revision, projectStatus };
    getMyProjectMembershipApi(projectId, {
      params: { includeProjectStatus: true, requireExistingProject: true },
      signal: controller.signal,
      skipToast: true,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setAccess({ ...request, membership: unwrapData(data) });
    }).catch(() => {
      if (!controller.signal.aborted) setAccess({ ...request, membership: null });
    });
    return () => controller.abort();
  }, [projectId, userId, revision, projectStatus]);

  const membership = access?.projectId === projectId && access.userId === userId &&
    access.revision === revision && access.projectStatus === projectStatus
    ? access.membership : null;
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
  const canDeleteTasks = !isReadOnly && isOwner && hasPermission('task.delete');
  const canManageColumns = !isReadOnly && isOwner && hasPermission('kanban.manage');
  return {
    role: membership?.role, isOwner, isReadOnly, canWriteTasks, canCreateTasks, canCommentTasks, canDeleteTasks, canManageColumns, reloadAccess,
  };
}
