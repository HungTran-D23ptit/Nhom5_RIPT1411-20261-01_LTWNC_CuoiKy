import axios from 'utils/axios';

export const getProjectKanbanApi = (projectId, config = {}) => {
  return axios.get(`/api/work/projects/${projectId}/kanban`, config);
};

export const createKanbanColumnApi = (projectId, payload) => {
  return axios.post(`/api/work/projects/${projectId}/kanban/columns`, payload);
};

export const deleteKanbanColumnApi = (projectId, columnId, boardVersion) => {
  return axios.delete(`/api/work/projects/${projectId}/kanban/columns/${columnId}`, {
    params: { boardVersion },
  });
};

export const moveKanbanTaskApi = (projectId, taskId, payload) => {
  return axios.patch(`/api/work/projects/${projectId}/tasks/${taskId}/placement`, payload);
};

export const createProjectTaskApi = (projectId, payload) => {
  return axios.post(`/api/work/projects/${projectId}/tasks`, payload);
};

export const updateProjectTaskApi = (projectId, taskId, payload) => {
  return axios.patch(`/api/work/projects/${projectId}/tasks/${taskId}`, payload);
};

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
