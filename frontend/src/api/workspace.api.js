import axios from 'utils/axios';

export const getMyPreferencesApi = (config = {}) => {
  return axios.get('/api/workspaces/preferences/me', config);
};

export const updateMyPreferencesApi = (payload) => {
  return axios.put('/api/workspaces/preferences/me', payload);
};

export const getWorkspaceHomeApi = (search = '', config = {}) => {
  return axios.get('/api/workspaces/home', {
    params: search ? { search } : {},
    ...config,
  });
};

export const getWorkspacesApi = (search = '', config = {}) => {
  return axios.get('/api/workspaces', {
    params: search ? { search } : {},
    ...config,
  });
};

export const createWorkspaceApi = (payload) => {
  return axios.post('/api/workspaces', payload);
};

export const getWorkspaceDetailApi = (workspaceId) => {
  return axios.get(`/api/workspaces/${workspaceId}`);
};

export const updateWorkspaceApi = (workspaceId, payload) => {
  return axios.patch(`/api/workspaces/${workspaceId}`, payload);
};

export const getProjectsApi = (params = {}, config = {}) => {
  return axios.get('/api/projects', { params, ...config });
};

export const createProjectApi = (payload) => {
  return axios.post('/api/projects', payload);
};

export const getProjectDetailApi = (projectId) => {
  return axios.get(`/api/projects/${projectId}`);
};

export const updateProjectApi = (projectId, payload) => {
  return axios.patch(`/api/projects/${projectId}`, payload);
};

export const closeProjectApi = (projectId) => {
  return axios.post(`/api/projects/${projectId}/close`);
};

export const reopenProjectApi = (projectId) => {
  return axios.post(`/api/projects/${projectId}/reopen`);
};

export const getProjectEvidencePolicyApi = (projectId, config = {}) => {
  return axios.get(`/api/projects/${projectId}/policies/evidence`, config);
};

export const updateProjectEvidencePolicyApi = (projectId, payload) => {
  return axios.put(`/api/projects/${projectId}/policies/evidence`, payload);
};

export const getMyProjectMembershipApi = (projectId, config = {}) => {
  return axios.get(`/api/projects/${projectId}/members/me`, config);
};

export const getProjectMembersApi = (projectId, config = {}) => {
  return axios.get(`/api/projects/${projectId}/members`, config);
};

export const updateProjectMemberRoleApi = (projectId, userId, payload) => {
  return axios.patch(`/api/projects/${projectId}/members/${userId}/role`, payload);
};

export const removeProjectMemberApi = (projectId, userId) => {
  return axios.delete(`/api/projects/${projectId}/members/${userId}`);
};

export const transferProjectOwnershipApi = (projectId, newOwnerUserId) => {
  return axios.post(`/api/projects/${projectId}/members/transfer-ownership`, {
    newOwnerUserId,
  });
};

export const leaveProjectApi = (projectId) => {
  return axios.post(`/api/projects/${projectId}/members/leave`);
};

export const getProjectInvitationsApi = (projectId, config = {}) => {
  return axios.get(`/api/projects/${projectId}/invitations`, config);
};

export const createProjectInvitationApi = (projectId, payload) => {
  return axios.post(`/api/projects/${projectId}/invitations`, payload);
};

export const resendProjectInvitationApi = (projectId, invitationId) => {
  return axios.post(`/api/projects/${projectId}/invitations/${invitationId}/resend`);
};

export const revokeProjectInvitationApi = (projectId, invitationId) => {
  return axios.delete(`/api/projects/${projectId}/invitations/${invitationId}`);
};

export const previewProjectInvitationApi = (token) => {
  return axios.get('/api/projects/invitations/preview', {
    params: { token },
    skipToast: true,
  });
};

export const getMyPendingInvitationsApi = (config = {}) => {
  return axios.get('/api/projects/invitations/me', config);
};

export const acceptProjectInvitationApi = (token) => {
  return axios.post('/api/projects/invitations/accept', { token });
};

export const declineProjectInvitationApi = (invitationId) => {
  return axios.post(`/api/projects/invitations/${invitationId}/decline`);
};

