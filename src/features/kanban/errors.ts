interface ApiError {
  status?: number;
  statusCode?: number;
  code?: string;
  response?: { status?: number };
  detail?: { code?: string };
  message?: string | string[];
}

const MESSAGES: Record<string, string> = {
  KANBAN_VERSION_CONFLICT: 'Bảng vừa thay đổi. Vui lòng kiểm tra lại và thử lại.',
  KANBAN_COLUMN_NAME_CONFLICT: 'Tên cột đã tồn tại trong bảng.',
  KANBAN_COLUMN_LIMIT: 'Bảng đã đạt tối đa 50 cột.',
  KANBAN_COLUMN_NOT_FOUND: 'Cột không còn tồn tại.',
  COLUMN_NOT_EMPTY: 'Cột vẫn còn công việc. Hãy chuyển hết công việc trước khi xóa.',
  LAST_COLUMN_IN_GROUP: 'Mỗi nhóm trạng thái phải còn ít nhất một cột.',
  KANBAN_CURSOR_CONFLICT: 'Danh sách thẻ đã thay đổi. Vui lòng thử lại.',
  KANBAN_ANCHOR_CONFLICT: 'Vị trí thẻ đã thay đổi. Vui lòng thử lại.',
  TASK_VERSION_CONFLICT: 'Công việc vừa được cập nhật bởi người khác.',
  TASK_DEPENDENCIES_UNMET: 'Công việc còn tiền đề chưa hoàn thành.',
  TASK_RESULT_SUBMISSION_REQUIRED: 'Hãy nộp kết quả để chuyển công việc sang nhóm Chờ duyệt.',
  TASK_RESULT_REVIEW_REQUIRED: 'Hãy duyệt kết quả trước khi chuyển công việc khỏi nhóm Chờ duyệt.',
  TASK_REOPEN_REQUIRED: 'Hãy mở lại công việc trước khi di chuyển.',
  TASK_STATE_CONFLICT: 'Không thể chuyển công việc sang nhóm trạng thái đã chọn.',
  PROJECT_NOT_ACTIVE: 'Dự án đã đóng, chỉ được xem.',
};

export const errorCode = (error: unknown) => {
  const value = error as ApiError | undefined;
  return value?.detail?.code ?? value?.code;
};
export const errorStatus = (error: unknown) => {
  const value = error as ApiError | undefined;
  return value?.status ?? value?.statusCode ?? value?.response?.status;
};

export function kanbanErrorMessage(error: unknown, forbidden = 'Bạn không có quyền thực hiện thao tác này trong dự án.') {
  const code = errorCode(error);
  const status = errorStatus(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (status === 403) return forbidden;
  if (status === 401) return 'Phiên đăng nhập đã hết hạn.';
  if (status === 502 || status === 503 || status === 504) return 'Máy chủ tạm thời không phản hồi. Vui lòng thử lại.';
  const value = error as ApiError | undefined;
  if (value?.code === 'ERR_NETWORK') return 'Không kết nối được Gateway. Hãy kiểm tra Docker và VITE_API_URL.';
  return (Array.isArray(value?.message) ? value.message.join(', ') : value?.message) || 'Đã có lỗi xảy ra. Vui lòng thử lại.';
}

export function shouldRefreshBoard(error: unknown) {
  const code = errorCode(error);
  const status = errorStatus(error);
  return Boolean(
    code?.endsWith('_VERSION_CONFLICT') ||
    ['KANBAN_CURSOR_CONFLICT', 'KANBAN_ANCHOR_CONFLICT', 'KANBAN_COLUMN_NOT_FOUND', 'PROJECT_NOT_ACTIVE'].includes(code ?? '') ||
    status === 403 || (status && status >= 500) || (error as ApiError | undefined)?.code === 'ERR_NETWORK',
  );
}

export function isUnconfirmedPlacement(error: unknown) {
  const status = errorStatus(error);
  return !status || status >= 500 || status === 408;
}

export function taskPlacementErrorMessage(error: unknown) {
  if (isUnconfirmedPlacement(error)) return 'Chưa xác nhận được vị trí đã lưu. Đang tải lại bảng.';
  const code = errorCode(error);
  const message = (error as ApiError | undefined)?.message;
  if (code === 'TASK_STATE_CONFLICT') {
    if (message === 'Review the pending result before moving the task to To Do') {
      return 'Hãy duyệt kết quả đang chờ trước khi chuyển công việc về Cần làm.';
    }
    if (message === 'Task must be TODO or IN_PROGRESS') {
      return 'Thành viên chỉ có thể di chuyển công việc thuộc nhóm Cần làm hoặc Đang làm.';
    }
  }
  if (errorStatus(error) === 404 && !code) return 'Không tìm thấy công việc hoặc dự án. Đang tải lại bảng.';
  return kanbanErrorMessage(error, 'Bạn không có quyền di chuyển công việc này.');
}
