import axios from 'utils/axios';

export const getProjects = (params = {}) => {
  return axios({
    method: 'get',
    url: '/api/projects',
    params,
  });
};

export const getProjectPermissionCatalog = () => {
  return axios({
    method: 'get',
    url: '/api/projects/permissions/catalog',
  });
};

export const getProjectRoles = (projectId) => {
  return axios({
    method: 'get',
    url: `/api/projects/${projectId}/roles`,
  });
};

export const createProjectRole = (projectId, data) => {
  return axios({
    method: 'post',
    url: `/api/projects/${projectId}/roles`,
    data,
  });
};

export const updateProjectRole = (projectId, roleId, data) => {
  return axios({
    method: 'put',
    url: `/api/projects/${projectId}/roles/${roleId}`,
    data,
  });
};

export const deleteProjectRole = (projectId, roleId) => {
  return axios({
    method: 'delete',
    url: `/api/projects/${projectId}/roles/${roleId}`,
  });
};

export const getProjectMembers = (projectId) => {
  return axios({
    method: 'get',
    url: `/api/projects/${projectId}/members`,
  });
};

export const assignProjectMemberRole = (projectId, userId, data) => {
  return axios({
    method: 'patch',
    url: `/api/projects/${projectId}/members/${userId}/role`,
    data,
  });
};

export const inviteProjectMember = (projectId, data) => {
  return axios({
    method: 'post',
    url: `/api/projects/${projectId}/invitations`,
    data,
  });
};

