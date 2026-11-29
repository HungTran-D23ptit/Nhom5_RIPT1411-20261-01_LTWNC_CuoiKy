import axios from 'utils/axios';

export const getUsers = (params = {}) => {
  return axios({
    method: 'get',
    url: '/api/admin/user',
    params,
  });
};

export const createUser = (data) => {
  return axios({
    method: 'post',
    url: '/api/admin/user',
    data,
  });
};

export const updateUser = (id, data) => {
  return axios({
    method: 'put',
    url: `/api/admin/user/${id}`,
    data,
  });
};

export const deleteUser = (id) => {
  return axios({
    method: 'delete',
    url: `/api/admin/user/${id}`,
  });
};

