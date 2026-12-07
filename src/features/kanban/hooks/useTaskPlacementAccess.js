import { useEffect, useMemo, useState } from 'react';
import { getProjectTaskApi } from 'api/board.api';
import { unwrapData } from 'src/features/shared/types/api';
import { assigneeIds } from 'src/features/work-task/taskFields';

export function useTaskPlacementAccess(projectId, userId, role, canWriteTasks) {
  const lookup = useMemo(() => ({ projectId, userId, owners: new Map(), requests: new Map() }), [projectId, userId]);
  const [, setRevision] = useState(0);

  useEffect(() => () => {
    for (const { controller } of lookup.requests.values()) controller.abort();
    lookup.requests.clear();
  }, [lookup]);

  const canPlaceTask = (task) => {
    if (!task || !canWriteTasks) return false;
    if (role === 'OWNER') return true;
    if (role !== 'MEMBER' || !['TODO', 'IN_PROGRESS'].includes(task.status)) return false;
    const assignees = assigneeIds(task);
    if (assignees.length) return assignees.includes(userId);
    if (task.createdBy) return task.createdBy === userId;
    const owner = lookup.owners.get(task.id);
    return owner?.version === task.version ? owner.allowed : undefined;
  };

  const checkPlacementAccess = async (task) => {
    const allowed = canPlaceTask(task);
    if (allowed !== undefined) return allowed;
    const pending = lookup.requests.get(task.id);
    if (pending?.version === task.version) return pending.promise;
    pending?.controller.abort();
    const controller = new AbortController();
    const promise = getProjectTaskApi(lookup.projectId, task.id, { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return false;
      const detail = unwrapData(data);
      if (detail?.version !== task.version) throw { status: 409, detail: { code: 'TASK_VERSION_CONFLICT' } };
      const verified = assigneeIds(detail).length === 0 && detail.createdBy === lookup.userId;
      lookup.owners.set(task.id, { version: task.version, allowed: verified });
      setRevision((value) => value + 1);
      return verified;
    }).finally(() => {
      if (lookup.requests.get(task.id)?.controller === controller) lookup.requests.delete(task.id);
    });
    lookup.requests.set(task.id, { version: task.version, controller, promise });
    return promise;
  };

  return { canPlaceTask, checkPlacementAccess };
}
