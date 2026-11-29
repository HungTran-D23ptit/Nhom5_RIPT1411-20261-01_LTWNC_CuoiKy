import axios from 'utils/axios';

export const getPermissions = () => {
  return axios({
    method: 'get',
    url: '/api/admin/permissions',
  });
};

export const getPermissionTypes = () => {
  return axios({
    method: 'get',
    url: '/api/admin/permissions/types',
  });
};

