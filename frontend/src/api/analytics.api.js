import axios from 'utils/axios';

export const getProjectDashboardApi = (projectId, config = {}) =>
  axios.get(`/api/analytics/projects/${encodeURIComponent(projectId)}/dashboard`, { ...config, skipToast: true });
