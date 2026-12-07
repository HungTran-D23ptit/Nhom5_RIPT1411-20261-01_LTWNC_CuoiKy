import axios from 'utils/axios';

// API Work 40–46 (board-service) qua Gateway: /api/work/projects/:projectId/...
const project = (projectId) => `/api/work/projects/${encodeURIComponent(projectId)}`;
const taskPath = (projectId, taskId) => `${project(projectId)}/tasks/${encodeURIComponent(taskId)}`;
const quiet = { skipToast: true };

// ---- 40. Time tracking ----
export const listTimeEntries = (projectId, taskId, params = {}) =>
  axios.get(`${taskPath(projectId, taskId)}/time-entries`, { params, ...quiet });
export const startTimer = (projectId, taskId, note) =>
  axios.post(`${taskPath(projectId, taskId)}/time-entries/start`, note ? { note } : {}, quiet);
export const stopTimer = (projectId, taskId, note) =>
  axios.post(`${taskPath(projectId, taskId)}/time-entries/stop`, note ? { note } : {}, quiet);
export const deleteTimeEntry = (projectId, taskId, entryId) =>
  axios.delete(`${taskPath(projectId, taskId)}/time-entries/${encodeURIComponent(entryId)}`, quiet);
export const getMyRunningTimer = (projectId) => axios.get(`${project(projectId)}/time-entries/running`, quiet);
export const getProjectTimeSummary = (projectId, config = {}) =>
  axios.get(`${project(projectId)}/time-entries/summary`, { ...quiet, ...config });

// ---- 41–43. Dependencies ----
export const getDependencies = (projectId, taskId, config = {}) =>
  axios.get(`${taskPath(projectId, taskId)}/dependencies`, { ...config, ...quiet });
export const setDependencies = (projectId, taskId, prerequisiteTaskIds) =>
  axios.put(`${taskPath(projectId, taskId)}/dependencies`, { prerequisiteTaskIds }, quiet);
export const removeDependency = (projectId, taskId, prerequisiteTaskId) =>
  axios.delete(`${taskPath(projectId, taskId)}/dependencies/${encodeURIComponent(prerequisiteTaskId)}`, quiet);
export const listBlockedTasks = (projectId, config = {}) =>
  axios.get(`${project(projectId)}/dependencies/blocked`, { ...quiet, ...config });
export const listDependencyIssues = (projectId) => axios.get(`${project(projectId)}/dependencies/issues`, quiet);

// ---- 44. Blockers ----
export const listTaskBlockers = (projectId, taskId, params = {}) =>
  axios.get(`${taskPath(projectId, taskId)}/blockers`, { params, ...quiet });
export const createBlocker = (projectId, taskId, payload) =>
  axios.post(`${taskPath(projectId, taskId)}/blockers`, payload, quiet);
export const resolveBlocker = (projectId, taskId, blockerId, resolution) =>
  axios.post(`${taskPath(projectId, taskId)}/blockers/${encodeURIComponent(blockerId)}/resolve`, { resolution }, quiet);
export const listProjectBlockers = (projectId, params = {}) =>
  axios.get(`${project(projectId)}/blockers`, { params, ...quiet });

// ---- 45. Extensions ----
export const listTaskExtensions = (projectId, taskId, params = {}) =>
  axios.get(`${taskPath(projectId, taskId)}/extension-requests`, { params, ...quiet });
export const requestExtension = (projectId, taskId, payload) =>
  axios.post(`${taskPath(projectId, taskId)}/extension-requests`, payload, quiet);
export const decideExtension = (projectId, taskId, requestId, payload) =>
  axios.post(`${taskPath(projectId, taskId)}/extension-requests/${encodeURIComponent(requestId)}/decision`, payload, quiet);
export const cancelExtension = (projectId, taskId, requestId) =>
  axios.post(`${taskPath(projectId, taskId)}/extension-requests/${encodeURIComponent(requestId)}/cancel`, {}, quiet);
export const listProjectExtensions = (projectId, params = {}) =>
  axios.get(`${project(projectId)}/extension-requests`, { params, ...quiet });

// ---- 46. Requirements ----
export const listRequirements = (projectId, params = {}) =>
  axios.get(`${project(projectId)}/requirements`, { params, ...quiet });
export const createRequirement = (projectId, payload) => axios.post(`${project(projectId)}/requirements`, payload, quiet);
export const updateRequirement = (projectId, requirementId, payload) =>
  axios.patch(`${project(projectId)}/requirements/${encodeURIComponent(requirementId)}`, payload, quiet);
export const deleteRequirement = (projectId, requirementId) =>
  axios.delete(`${project(projectId)}/requirements/${encodeURIComponent(requirementId)}`, quiet);

/** Lấy thông báo lỗi tiếng Việt dễ hiểu từ lỗi API (interceptor đã trả về body lỗi). */
export function workErrorMessage(error, fallback = 'Đã có lỗi xảy ra, vui lòng thử lại') {
  const status = error?.statusCode ?? error?.response?.status;
  const raw = error?.message;
  const message = Array.isArray(raw) ? raw.join(', ') : raw;
  if (status === 403) return message ? `Bạn không có quyền thực hiện thao tác này (${message})` : 'Bạn không có quyền thực hiện thao tác này';
  if (status === 404) return message || 'Không tìm thấy dữ liệu (task hoặc dự án chưa có trên hệ thống)';
  if (error?.code === 'ERR_NETWORK' || message === 'Network Error') return 'Không kết nối được máy chủ (Gateway localhost:3000)';
  return message || fallback;
}
