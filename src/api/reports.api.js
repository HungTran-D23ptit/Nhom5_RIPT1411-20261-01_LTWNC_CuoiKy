import axios from 'utils/axios';

const analyticsHost = import.meta.env.VITE_ANALYTICS_API_URL || '';

const projectBase = (projectId) =>
  analyticsHost
    ? `${analyticsHost}/analytics/projects/${encodeURIComponent(projectId)}`
    : `/api/analytics/projects/${encodeURIComponent(projectId)}`;

export const getReportWorkloadApi = (projectId, config = {}) =>
  axios.get(`${projectBase(projectId)}/analysis/workload`, {
    skipToast: true,
    ...config,
  });

export const getReportCapabilitiesApi = (projectId, config = {}) =>
  axios.get(`${projectBase(projectId)}/analysis/capabilities`, {
    skipToast: true,
    ...config,
  });

export const getReportsListApi = (projectId, params = {}, config = {}) =>
  axios.get(`${projectBase(projectId)}/reports`, {
    params,
    skipToast: true,
    ...config,
  });

export const getReportDetailApi = (projectId, reportId, config = {}) =>
  axios.get(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}`, {
    skipToast: true,
    ...config,
  });

export const getReportVersionsApi = (projectId, reportId, config = {}) =>
  axios.get(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}/versions`, {
    skipToast: true,
    ...config,
  });

export const createReportApi = (projectId, payload, config = {}) =>
  axios.post(`${projectBase(projectId)}/reports`, payload, config);

export const updateReportApi = (projectId, reportId, payload, config = {}) =>
  axios.patch(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}`, payload, config);

export const finalizeReportApi = (projectId, reportId, payload, config = {}) =>
  axios.post(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}/finalize`, payload, config);

export const publishReportApi = (projectId, reportId, payload, config = {}) =>
  axios.post(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}/publish`, payload, config);

export const updateReportViewersApi = (projectId, reportId, payload, config = {}) =>
  axios.put(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}/viewers`, payload, config);

export const updateReportMemberCommentApi = (projectId, reportId, memberId, payload, config = {}) =>
  axios.put(
    `${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}/member-comments/${encodeURIComponent(memberId)}`,
    payload,
    config,
  );

export const refreshReportApi = (projectId, reportId, payload, config = {}) =>
  axios.post(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}/refresh`, payload, config);

export const createReportVersionApi = (projectId, reportId, payload, config = {}) =>
  axios.post(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}/versions`, payload, config);

export const deleteReportApi = (projectId, reportId, revision, config = {}) =>
  axios.delete(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}`, {
    params: { revision },
    ...config,
  });

export const exportReportApi = (projectId, reportId, format, config = {}) =>
  axios.get(`${projectBase(projectId)}/reports/${encodeURIComponent(reportId)}/export`, {
    params: { format },
    responseType: 'blob',
    ...config,
  });
