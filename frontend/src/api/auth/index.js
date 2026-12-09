import axios from "utils/axios";
import { JWT_HOST_API } from "configs/auth.config";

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

export const updateProfileApi = (payload) => {
  return axios.put("/api/user/profile", payload);
};

export const uploadAvatarApi = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return axios.post("/api/user/profile/avatar", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};

export const resolveAvatarUrl = (avatar) => {
  if (!avatar || typeof avatar !== "string") return "";
  if (avatar.startsWith("http://") || avatar.startsWith("https://") || avatar.startsWith("data:")) {
    return avatar;
  }
  const base = (JWT_HOST_API || "").replace(/\/+$/, "");
  return `${base}${avatar.startsWith("/") ? avatar : `/${avatar}`}`;
};

export const getMe = () => {
  return axios.get("/api/user/profile");
};

