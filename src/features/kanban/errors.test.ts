import { describe, expect, it } from 'vitest';
import { kanbanErrorMessage, shouldRefreshBoard } from './errors';

describe('Kanban errors', () => {
  it.each([
    ['KANBAN_VERSION_CONFLICT', 'Bảng vừa thay đổi'],
    ['KANBAN_COLUMN_NAME_CONFLICT', 'Tên cột đã tồn tại'],
    ['KANBAN_COLUMN_LIMIT', 'tối đa 50 cột'],
    ['KANBAN_COLUMN_NOT_FOUND', 'Cột không còn tồn tại'],
    ['COLUMN_NOT_EMPTY', 'Cột vẫn còn công việc'],
    ['LAST_COLUMN_IN_GROUP', 'Mỗi nhóm trạng thái'],
    ['KANBAN_CURSOR_CONFLICT', 'Danh sách thẻ đã thay đổi'],
    ['KANBAN_ANCHOR_CONFLICT', 'Vị trí thẻ đã thay đổi'],
    ['TASK_VERSION_CONFLICT', 'Công việc vừa được cập nhật'],
    ['TASK_DEPENDENCIES_UNMET', 'tiền đề chưa hoàn thành'],
    ['TASK_RESULT_SUBMISSION_REQUIRED', 'nộp kết quả'],
    ['TASK_RESULT_REVIEW_REQUIRED', 'duyệt kết quả'],
    ['TASK_REOPEN_REQUIRED', 'mở lại'],
    ['TASK_STATE_CONFLICT', 'Không thể chuyển công việc'],
    ['PROJECT_NOT_ACTIVE', 'Dự án đã đóng'],
  ])('translates %s from either backend response format', (code, expected) => {
    expect(kanbanErrorMessage({ status: 409, detail: { code } })).toContain(expected);
    expect(kanbanErrorMessage({ statusCode: 409, code })).toContain(expected);
  });

  it('handles expired sessions, permission changes and connection errors', () => {
    expect(kanbanErrorMessage({ status: 401 })).toContain('Phiên đăng nhập');
    expect(kanbanErrorMessage({ statusCode: 403 })).toContain('không có quyền');
    expect(kanbanErrorMessage({ response: { status: 503 } })).toContain('Máy chủ tạm thời');
    expect(kanbanErrorMessage({ code: 'ERR_NETWORK' })).toContain('VITE_API_URL');
    expect(shouldRefreshBoard({ statusCode: 409, code: 'KANBAN_VERSION_CONFLICT' })).toBe(true);
    expect(shouldRefreshBoard({ status: 409, detail: { code: 'KANBAN_COLUMN_NAME_CONFLICT' } })).toBe(false);
  });
});
