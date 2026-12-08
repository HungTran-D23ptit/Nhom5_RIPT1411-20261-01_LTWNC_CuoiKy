import axios from 'axios';
import { toast } from 'sonner';
import { JWT_HOST_API } from 'configs/auth.config';

const axiosInstance = axios.create({
  baseURL: JWT_HOST_API,
});

axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken') || localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosInstance.interceptors.response.use(
  (response) => {
    const config = response.config || {};
    if (!config.skipToast) {
      const method = (config.method || '').toLowerCase();
      if (method !== 'get' || config.showSuccessToast) {
        const message =
          response.data?.data?.message ||
          (response.data?.message &&
          response.data?.message !== 'OK' &&
          response.data?.message !== 'Created' &&
          !String(response.data?.message).startsWith('http.success.')
            ? response.data.message
            : null);

        if (message) {
          toast.success(Array.isArray(message) ? message.join(', ') : message);
        }
      }
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config || {};
    const url = originalRequest.url || '';
    const isAuthRoute =
      url.includes('/api/auth/login') ||
      url.includes('/api/auth/signup') ||
      url.includes('/api/auth/register') ||
      url.includes('/api/auth/refresh');

    if (error.response && error.response.status === 401 && !originalRequest._retry && !isAuthRoute) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const res = await axios.get(`${JWT_HOST_API}/api/auth/refresh`, {
            headers: { Authorization: `Bearer ${refreshToken}` },
            skipToast: true,
          });
          const resData = res.data?.data || res.data;
          const newAccessToken = resData?.accessToken;
          if (newAccessToken) {
            localStorage.setItem('authToken', newAccessToken);
            localStorage.setItem('token', newAccessToken);
            if (resData.refreshToken) {
              localStorage.setItem('refreshToken', resData.refreshToken);
            }
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return axiosInstance(originalRequest);
          }
        } catch {
          localStorage.removeItem('authToken');
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          delete axiosInstance.defaults.headers.common.Authorization;
        }
      }
    }

    let resData = error.response?.data;
    if (resData instanceof Blob && (!resData.type || resData.type.includes('json') || resData.type.includes('text'))) {
      try {
        const text = await resData.text();
        resData = JSON.parse(text);
        if (error.response) {
          error.response.data = resData;
        }
      } catch {
        resData = undefined;
      }
    }

    if (!originalRequest.skipToast) {
      let errorMsg =
        resData?.message ||
        resData?.error ||
        (typeof resData === 'string' && resData.length < 150 ? resData : null) ||
        (error.message === 'Network Error'
          ? 'Không thể kết nối tới máy chủ, vui lòng thử lại'
          : error.message) ||
        'Đã có lỗi xảy ra, vui lòng thử lại';

      if (Array.isArray(errorMsg)) {
        errorMsg = errorMsg.join(', ');
      }

      if (errorMsg) {
        toast.error(errorMsg);
      }
    }

    return Promise.reject(resData || error);
  }
);

export default axiosInstance;
