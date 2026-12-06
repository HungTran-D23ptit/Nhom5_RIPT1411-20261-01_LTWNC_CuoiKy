import axios from 'utils/axios';

const quiet = { skipToast: true };

export const getProjectAlertsApi = (projectId, params, config = {}) =>
  axios.get(`/api/work/projects/${encodeURIComponent(projectId)}/alerts`, { ...config, ...quiet, params });

export const getProjectTaskApi = (projectId, taskId, config = {}) =>
  axios.get(`/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`, { ...config, ...quiet });

export const getProjectTaskHistoryApi = (projectId, taskId, params, config = {}) =>
  axios.get(`/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/history`, { ...config, ...quiet, params });

export const setProjectTaskLabelsApi = (projectId, taskId, payload) =>
  axios.put(`/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/labels`, payload, quiet);

export const getProjectTaskCalendarApi = (projectId, params, config = {}) =>
  axios.get(`/api/work/projects/${encodeURIComponent(projectId)}/task-calendar`, { ...config, ...quiet, params });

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
  return axios.get(`/api/work/projects/${projectId}/tasks`, { ...quiet, ...config, params });
};

export const createProjectTaskApi = (projectId, payload, config) => {
  return axios.post(`/api/work/projects/${projectId}/tasks`, payload, config);
};

export const updateProjectTaskApi = (projectId, taskId, payload, config) => {
  return axios.patch(`/api/work/projects/${projectId}/tasks/${taskId}`, payload, config);
};

export const assignProjectTaskApi = (projectId, taskId, payload) =>
  axios.patch(`/api/work/projects/${projectId}/tasks/${taskId}/assignee`, payload, quiet);

export const deleteProjectTaskApi = (projectId, taskId, version) => {
  return axios.delete(`/api/work/projects/${projectId}/tasks/${taskId}`, {
    params: { version },
  });
};

export const getProjectLabelsApi = (projectId, config = {}) => {
  return axios.get(`/api/work/projects/${projectId}/labels`, config);
};

export const createProjectLabelApi = (projectId, payload) => {
  return axios.post(`/api/work/projects/${projectId}/labels`, payload);
};

export const deleteProjectLabelApi = (projectId, labelId) => {
  return axios.delete(`/api/work/projects/${projectId}/labels/${labelId}`);
};
