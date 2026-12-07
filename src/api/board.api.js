import axios from 'utils/axios';

const quiet = { skipToast: true };
const workProject = (projectId) => `/api/work/projects/${encodeURIComponent(projectId)}`;
const workTask = (projectId, taskId) => `${workProject(projectId)}/tasks/${encodeURIComponent(taskId)}`;
const taskChecklist = (projectId, taskId) => `${workTask(projectId, taskId)}/checklist`;
const taskComments = (projectId, taskId) => `${workTask(projectId, taskId)}/comments`;
const projectLabel = (projectId, labelId) => `${workProject(projectId)}/labels/${encodeURIComponent(labelId)}`;

export const getProjectAlertsApi = (projectId, params, config = {}) =>
  axios.get(`/api/work/projects/${encodeURIComponent(projectId)}/alerts`, { ...config, ...quiet, params });

export const getProjectTaskApi = (projectId, taskId, config = {}) =>
  axios.get(`/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`, { ...config, ...quiet });

export const getProjectTaskHistoryApi = (projectId, taskId, params, config = {}) =>
  axios.get(`${workTask(projectId, taskId)}/history`, { ...config, ...quiet, params });

export const getProjectTaskCommentsApi = (projectId, taskId, params, config = {}) =>
  axios.get(taskComments(projectId, taskId), { ...config, ...quiet, params });

export const createProjectTaskCommentApi = (projectId, taskId, payload, config = {}) =>
  axios.post(taskComments(projectId, taskId), payload, { ...config, ...quiet });

export const updateProjectTaskCommentApi = (projectId, taskId, commentId, payload, config = {}) =>
  axios.patch(`${taskComments(projectId, taskId)}/${encodeURIComponent(commentId)}`, payload, { ...config, ...quiet });

export const deleteProjectTaskCommentApi = (projectId, taskId, commentId, version, config = {}) =>
  axios.delete(`${taskComments(projectId, taskId)}/${encodeURIComponent(commentId)}`, { ...config, ...quiet, params: { version } });

export const setProjectTaskLabelsApi = (projectId, taskId, payload, config = {}) =>
  axios.put(`${workProject(projectId)}/tasks/${encodeURIComponent(taskId)}/labels`, payload, { ...quiet, ...config });

export const getTaskChecklistApi = (projectId, taskId, config = {}) =>
  axios.get(taskChecklist(projectId, taskId), { ...quiet, ...config });

export const createChecklistItemApi = (projectId, taskId, payload) =>
  axios.post(taskChecklist(projectId, taskId), payload, quiet);

export const updateChecklistItemApi = (projectId, taskId, itemId, payload) =>
  axios.patch(`${taskChecklist(projectId, taskId)}/${encodeURIComponent(itemId)}`, payload, quiet);

export const deleteChecklistItemApi = (projectId, taskId, itemId, version) =>
  axios.delete(`${taskChecklist(projectId, taskId)}/${encodeURIComponent(itemId)}`, { ...quiet, params: { version } });

export const getProjectTaskCalendarApi = (projectId, params, config = {}) =>
  axios.get(`/api/work/projects/${encodeURIComponent(projectId)}/task-calendar`, { ...config, ...quiet, params });

export const getProjectTaskTimelineApi = (projectId, params, config = {}) =>
  axios.get(`${workProject(projectId)}/timeline`, { ...config, ...quiet, params });

export const getProjectTeamProgressApi = (projectId, { signal } = {}) =>
  axios.get(`${workProject(projectId)}/progress`, { ...quiet, signal });

export const getProjectPersonalProgressApi = (projectId, { signal } = {}) =>
  axios.get(`${workProject(projectId)}/progress/me`, { ...quiet, signal });

export const getProjectKanbanApi = (projectId, config = {}) => {
  return axios.get(`/api/work/projects/${projectId}/kanban`, { ...quiet, ...config });
};

export const getKanbanColumnTasksApi = (projectId, columnId, params, config = {}) => {
  return axios.get(`/api/work/projects/${projectId}/kanban/columns/${columnId}/tasks`, {
    ...quiet, ...config, params,
  });
};

export const createKanbanColumnApi = (projectId, payload, config = {}) => {
  return axios.post(`/api/work/projects/${projectId}/kanban/columns`, payload, { ...quiet, ...config });
};

export const renameKanbanColumnApi = (projectId, columnId, payload, config = {}) => {
  return axios.patch(`/api/work/projects/${projectId}/kanban/columns/${columnId}`, payload, { ...quiet, ...config });
};

export const reorderKanbanColumnsApi = (projectId, payload, config = {}) => {
  return axios.put(`/api/work/projects/${projectId}/kanban/columns/order`, payload, { ...quiet, ...config });
};

export const deleteKanbanColumnApi = (projectId, columnId, boardVersion, config = {}) => {
  return axios.delete(`/api/work/projects/${projectId}/kanban/columns/${columnId}`, {
    ...quiet,
    ...config,
    params: { boardVersion },
  });
};

export const moveKanbanTaskApi = (projectId, taskId, payload, config = {}) => {
  return axios.patch(`/api/work/projects/${projectId}/tasks/${taskId}/placement`, payload, { ...quiet, ...config });
};

export const getProjectTaskListApi = (projectId, params, config = {}) => {
  return axios.get(`${workProject(projectId)}/tasks`, { ...quiet, ...config, params });
};

export const getMyTasksApi = (params, config = {}) =>
  axios.get('/api/work/my-tasks', { ...quiet, ...config, params });

export const getProjectMyTasksApi = (projectId, params, config = {}) =>
  axios.get(`${workProject(projectId)}/my-tasks`, { ...quiet, ...config, params });

export const createProjectTaskApi = (projectId, payload, config) => {
  return axios.post(`/api/work/projects/${projectId}/tasks`, payload, config);
};

export const updateProjectTaskApi = (projectId, taskId, payload, config) => {
  return axios.patch(`/api/work/projects/${projectId}/tasks/${taskId}`, payload, config);
};

export const assignProjectTaskApi = (projectId, taskId, payload) =>
  axios.patch(`/api/work/projects/${projectId}/tasks/${taskId}/assignee`, payload, quiet);

export const deleteProjectTaskApi = (projectId, taskId, version, config = {}) => {
  return axios.delete(`/api/work/projects/${projectId}/tasks/${taskId}`, {
    ...config,
    params: { ...config.params, version },
  });
};

export const reopenProjectTaskApi = (projectId, taskId, payload, config) =>
  axios.post(`/api/work/projects/${projectId}/tasks/${taskId}/reopen`, payload, config);

/** @param {string} projectId @param {import('axios').AxiosRequestConfig} [config] */
export const getProjectLabelsApi = (projectId, config = {}) => {
  return axios.get(`${workProject(projectId)}/labels`, { ...quiet, ...config });
};

export const createProjectLabelApi = (projectId, payload, config = {}) => {
  return axios.post(`${workProject(projectId)}/labels`, payload, { ...quiet, ...config });
};

export const updateProjectLabelApi = (projectId, labelId, payload, config = {}) => {
  return axios.patch(projectLabel(projectId, labelId), payload, { ...quiet, ...config });
};

export const deleteProjectLabelApi = (projectId, labelId, config = {}) => {
  return axios.delete(projectLabel(projectId, labelId), { ...quiet, ...config });
};
