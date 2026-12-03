import 'axios';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Suppress the global sonner toast raised by `utils/axios` interceptors. */
    skipToast?: boolean;
    showSuccessToast?: boolean;
  }
}
