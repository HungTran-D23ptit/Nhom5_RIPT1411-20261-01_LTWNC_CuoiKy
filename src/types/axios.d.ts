import 'axios';

declare module 'axios' {
  interface AxiosRequestConfig {
    skipToast?: boolean;
    showSuccessToast?: boolean;
  }
}
