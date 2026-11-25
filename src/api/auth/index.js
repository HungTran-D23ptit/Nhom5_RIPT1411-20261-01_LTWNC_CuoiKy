import axios from "utils/axios";

export const loginApi = (payload) => {
  return axios.post("/api/auth/login", payload);
};

export const registerApi = (payload) => {
  return axios.post("/api/auth/register", payload);
};

export const verifyTokenApi = () => {
  return axios.get("/api/auth/verify");
};

export const refreshTokenApi = (refreshToken) => {
  return axios.get("/api/auth/refresh", {
    headers: {
      Authorization: `Bearer ${refreshToken}`,
    },
  });
};

export const logoutApi = () => {
  return axios.post("/api/auth/logout");
};

export const revokeSessionApi = () => {
  return axios.post("/api/auth/revoke");
};

export const forgotPasswordApi = (payload) => {
  return axios.post("/api/auth/forgot-password", payload);
};

export const resetPasswordApi = (payload) => {
  return axios.post("/api/auth/reset-password", payload);
};

export const changePasswordApi = (payload) => {
  return axios.post("/api/auth/change-password", payload);
};

export const getProfileApi = () => {
  return axios.get("/api/user/profile");
};

export const getMe = () => {
  return axios.get("/api/user/profile");
};

