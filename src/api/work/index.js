import axios from 'utils/axios';

const project = (projectId) => `/api/work/projects/${encodeURIComponent(projectId)}`;
const taskPath = (projectId, taskId) => `${project(projectId)}/tasks/${encodeURIComponent(taskId)}`;
const quiet = { skipToast: true };

export const getDependencies = (projectId, taskId, config = {}) =>
  axios.get(`${taskPath(projectId, taskId)}/dependencies`, { ...config, ...quiet });
export const setDependencies = (projectId, taskId, prerequisiteTaskIds) =>
  axios.put(`${taskPath(projectId, taskId)}/dependencies`, { prerequisiteTaskIds });
export const removeDependency = (projectId, taskId, prerequisiteTaskId) =>
  axios.delete(`${taskPath(projectId, taskId)}/dependencies/${encodeURIComponent(prerequisiteTaskId)}`);
export const listBlockedTasks = (projectId, config = {}) =>
  axios.get(`${project(projectId)}/dependencies/blocked`, { ...quiet, ...config });
export const listDependencyIssues = (projectId) => axios.get(`${project(projectId)}/dependencies/issues`, quiet);

export const listTaskBlockers = (projectId, taskId, params = {}) =>
  axios.get(`${taskPath(projectId, taskId)}/blockers`, { params, ...quiet });
export const createBlocker = (projectId, taskId, payload) =>
  axios.post(`${taskPath(projectId, taskId)}/blockers`, payload);
export const resolveBlocker = (projectId, taskId, blockerId, resolution) =>
  axios.post(`${taskPath(projectId, taskId)}/blockers/${encodeURIComponent(blockerId)}/resolve`, { resolution });
export const listProjectBlockers = (projectId, params = {}) =>
  axios.get(`${project(projectId)}/blockers`, { params, ...quiet });

export const listTaskExtensions = (projectId, taskId, params = {}) =>
  axios.get(`${taskPath(projectId, taskId)}/extension-requests`, { params, ...quiet });
export const requestExtension = (projectId, taskId, payload) =>
  axios.post(`${taskPath(projectId, taskId)}/extension-requests`, payload);
export const decideExtension = (projectId, taskId, requestId, payload) =>
  axios.post(`${taskPath(projectId, taskId)}/extension-requests/${encodeURIComponent(requestId)}/decision`, payload);
export const cancelExtension = (projectId, taskId, requestId) =>
  axios.post(`${taskPath(projectId, taskId)}/extension-requests/${encodeURIComponent(requestId)}/cancel`, {});
export const listProjectExtensions = (projectId, params = {}) =>
  axios.get(`${project(projectId)}/extension-requests`, { params, ...quiet });

export const listRequirements = (projectId, params = {}) =>
  axios.get(`${project(projectId)}/requirements`, { params, ...quiet });
export const createRequirement = (projectId, payload) => axios.post(`${project(projectId)}/requirements`, payload);
export const updateRequirement = (projectId, requirementId, payload) =>
  axios.patch(`${project(projectId)}/requirements/${encodeURIComponent(requirementId)}`, payload);
export const deleteRequirement = (projectId, requirementId) =>
  axios.delete(`${project(projectId)}/requirements/${encodeURIComponent(requirementId)}`);
// Nghiệm thu yêu cầu (API requirements-evidence, chỉ Owner).
export const acceptRequirement = (projectId, requirementId, comment) =>
  axios.post(`${project(projectId)}/requirements/${encodeURIComponent(requirementId)}/acceptance`, comment ? { comment } : {});

export function workErrorMessage(error, fallback = 'Đã có lỗi xảy ra, vui lòng thử lại') {
  const status = error?.status ?? error?.statusCode ?? error?.response?.status;
  const raw = error?.message;
  const message = Array.isArray(raw) ? raw.join(', ') : raw;
  if (status === 403) return message ? `Bạn không có quyền thực hiện thao tác này (${message})` : 'Bạn không có quyền thực hiện thao tác này';
  if (status === 404) return message || 'Không tìm thấy dữ liệu (công việc hoặc dự án chưa tồn tại)';
  if (error?.code === 'ERR_NETWORK' || message === 'Network Error') return 'Không kết nối được máy chủ, vui lòng thử lại';
  return message || fallback;
}
