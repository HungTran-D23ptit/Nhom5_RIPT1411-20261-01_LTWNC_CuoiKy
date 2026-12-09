import { errorCode, errorStatus } from 'src/features/kanban/errors';

type Section = 'dashboard' | 'alerts' | 'activity';

const forbiddenMessages = {
  dashboard: 'Bạn không có quyền xem thống kê của dự án này.',
  alerts: 'Bạn không có quyền xem cảnh báo của dự án này.',
  activity: 'Bạn không còn quyền xem nhật ký của dự án này.',
};

export function overviewErrorMessage(error: unknown, section: Section) {
  if (errorCode(error) === 'ERR_NETWORK') return 'Không kết nối được máy chủ. Hãy kiểm tra Docker và VITE_API_URL.';

  switch (errorStatus(error)) {
    case 401: return 'Phiên đăng nhập đã hết hạn.';
    case 403: return forbiddenMessages[section];
    case 404: return 'Không tìm thấy dự án.';
    case 502:
    case 503: return 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại.';
    case 504: return 'Máy chủ phản hồi quá chậm. Vui lòng thử lại.';
    default: return 'Đã có lỗi xảy ra, vui lòng thử lại.';
  }
}
