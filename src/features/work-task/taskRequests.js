import {
  createProjectTaskApi, getProjectTaskApi, moveKanbanTaskApi, setProjectTaskLabelsApi, updateProjectTaskApi,
} from 'api/board.api';
import { setDependencies } from 'api/work';
import { unwrapData } from 'src/features/shared/types/api';
import { sameField, taskFields } from './taskFields';

export async function readTask(projectId, taskId, signal) {
  const task = unwrapData((await getProjectTaskApi(projectId, taskId, { signal })).data);
  if (task?.id !== taskId || !Number.isSafeInteger(task.version) || task.version < 1) throw new Error('Không đọc được phiên bản công việc.');
  return task;
}

export async function createTask(projectId, values, config) {
  const { title, description, priority, startDate, dueDate, assigneeId } = values;
  const response = await createProjectTaskApi(projectId, {
    title: title.trim(), description, priority, startDate, dueDate, ...(assigneeId && { assigneeId }),
  }, config);
  const task = unwrapData(response.data);
  if (!task?.id || !Number.isSafeInteger(task.version)) throw new Error('Không xác định được công việc vừa tạo. Hãy kiểm tra danh sách.');
  return task;
}

// The form keeps the last acknowledged write so a retry resumes at the failed step.
export async function saveTaskDraft({ projectId, base, values, permissions, columns, onCommit }) {
  const creating = !base;
  let task = base;
  const remember = (data) => {
    task = { ...task, ...data };
    onCommit(task);
  };

  if (creating) {
    remember(await createTask(projectId, values, { skipToast: true }));
  } else {
    const previous = taskFields(task);
    const editable = permissions.edit ? ['title', 'description'] : [];
    if (permissions.editPriority) editable.push('priority', 'startDate');
    const changes = Object.fromEntries(editable.filter((key) => values[key] !== previous[key]).map((key) => [key, values[key]]));
    if (Object.hasOwn(changes, 'title')) changes.title = changes.title.trim();
    if (Object.keys(changes).length) {
      remember(unwrapData((await updateProjectTaskApi(projectId, task.id, { version: task.version, ...changes }, { skipToast: true })).data));
    }
  }

  if ((creating || permissions.edit) && !sameField(task.labelIds ?? [], values.labelIds)) {
    remember(unwrapData((await setProjectTaskLabelsApi(projectId, task.id, { version: task.version, labelIds: values.labelIds })).data));
  }

  if ((creating || permissions.dependencies) && !sameField(task.dependsOnTaskIds ?? [], values.dependsOnTaskIds)) {
    const latest = await readTask(projectId, task.id);
    if (latest.version !== task.version) {
      throw { status: 409, detail: { code: 'TASK_VERSION_CONFLICT', currentVersion: latest.version } };
    }
    // This endpoint replaces the array and currently has no expected version in its DTO.
    await setDependencies(projectId, task.id, values.dependsOnTaskIds);
    remember({ dependsOnTaskIds: values.dependsOnTaskIds, version: null });
    remember(await readTask(projectId, task.id));
  }

  const target = columns.find((column) => column.id === values.columnId);
  if ((creating || permissions.edit) && target && target.id !== task.columnId) {
    const moved = unwrapData((await moveKanbanTaskApi(projectId, task.id, {
      version: task.version, targetColumnId: target.id, beforeTaskId: null,
    })).data);
    remember({ columnId: moved.columnId, status: moved.status, version: moved.version });
  }
  return task;
}
