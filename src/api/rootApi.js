import axios from "axios";
import { toast } from "sonner";
import { getAuthToken } from "../utils/localStorage.js";

const baseUrl = import.meta.env.VITE_API_URL;
const token = getAuthToken();

export const apiAxios = axios.create({
  withCredentials: true,
  baseURL: `${baseUrl}`,
  headers: {
    "Content-Type": "application/json",
    Authorization: token ? `Bearer ${token}` : "",
  },
});

apiAxios.interceptors.request.use(
  (request) => {
    return request;
  },
  (error) => {
    return Promise.reject(error);
  },
);

apiAxios.interceptors.response.use(
  function (response) {
    if (!response.config?.skipToast && response.config?.method !== 'get') {
      const message = response.data?.message || response.data?.data?.message;
      if (message && message !== 'OK' && message !== 'Created' && !String(message).startsWith('http.success.')) {
        toast.success(Array.isArray(message) ? message.join(', ') : message);
      }
    }
    return response;
  },
  function (error) {
    if (!error.config?.skipToast) {
      const resData = error.response?.data;
      let errorMsg =
        resData?.message ||
        resData?.error ||
        (typeof resData === 'string' && resData.length < 150 ? resData : null) ||
        error.message ||
        'Đã có lỗi xảy ra';

      if (Array.isArray(errorMsg)) {
        errorMsg = errorMsg.join(', ');
      }
      if (errorMsg) {
        toast.error(errorMsg);
      }
    }
    return Promise.reject(error);
  },
);
