import axios from 'utils/axios';

export const getRoles = (params = {}) => {
  return axios({
    method: 'get',
    url: '/api/admin/roles',
    params,
  });
};

export const getRoleById = (id) => {
  return axios({
    method: 'get',
    url: `/api/admin/roles/${id}`,
  });
};

export const createRole = (data) => {
  return axios({
    method: 'post',
    url: '/api/admin/roles',
    data,
  });
};

export const updateRole = (id, data) => {
  return axios({
    method: 'put',
    url: `/api/admin/roles/${id}`,
    data,
  });
};

export const deleteRole = (id) => {
  return axios({
    method: 'delete',
    url: `/api/admin/roles/${id}`,
  });
};

