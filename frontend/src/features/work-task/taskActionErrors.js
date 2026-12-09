import { errorCode, errorStatus } from 'src/features/kanban/errors';

export function isUnconfirmedTaskWrite(error) {
  const status = errorStatus(error);
  return !status || status === 408 || status >= 500;
}

export function taskAccessChanged(error) {
  return [401, 403].includes(errorStatus(error)) || errorCode(error) === 'PROJECT_NOT_ACTIVE';
}

export function needsNewTaskVersion(error) {
  return errorCode(error) === 'TASK_VERSION_CONFLICT' || errorStatus(error) === 400;
}

export const isCompletedTask = (task) => ['DONE', 'COMPLETED'].includes(task?.status);
