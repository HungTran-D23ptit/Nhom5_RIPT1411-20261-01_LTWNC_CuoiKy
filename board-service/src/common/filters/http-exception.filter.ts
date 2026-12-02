import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import {
  MongoNetworkError,
  MongoOperationTimeoutError,
  MongoServerError,
  MongoServerSelectionError,
} from 'mongodb';
import { ApiErrorResponse } from '../interfaces/api-response.interface';

interface ResolvedError {
  status: number;
  message: string;
  detail?: unknown;
}

function hasStringProperty<TKey extends string>(
  value: unknown,
  key: TKey,
): value is Record<TKey, string> {
  return (
    typeof value === 'object' &&
    value !== null &&
    key in value &&
    typeof (value as Record<TKey, unknown>)[key] === 'string'
  );
}

function translateErrorMessage(msg: string): string {
  if (!msg || typeof msg !== 'string') return 'Đã xảy ra lỗi không xác định';
  const exact: Record<string, string> = {
    Unauthorized: 'Vui lòng đăng nhập để tiếp tục',
    Forbidden: 'Bạn không có quyền truy cập chức năng này',
    'Forbidden resource': 'Bạn không có quyền truy cập chức năng này',
    'Not Found': 'Không tìm thấy tài nguyên yêu cầu',
    'Internal server error': 'Lỗi máy chủ nội bộ',
    'Validation failed': 'Dữ liệu đầu vào không hợp lệ',
    'One of the identifiers is not valid': 'Mã định danh không hợp lệ',
    'The resource already exists': 'Tài nguyên đã tồn tại',
    'The database operation timed out': 'Truy vấn cơ sở dữ liệu quá thời gian quy định',
    'The database is unavailable': 'Cơ sở dữ liệu hiện không khả dụng',
    'A bearer access token is required': 'Vui lòng đăng nhập để tiếp tục',
    'Authenticated user information is required': 'Vui lòng đăng nhập để tiếp tục',
    'Internal service token is invalid': 'Mã xác thực nội bộ không hợp lệ',
    'Project ID is required': 'Thiếu mã dự án',
    'Project was not found in Workspace': 'Không tìm thấy dự án',
    'The project must be active': 'Dự án đã đóng, chỉ cho phép xem và không thể chỉnh sửa',
    'Your project role cannot perform this action': 'Bạn không có quyền thực hiện chức năng này trong dự án',
    'You are not a member of this project': 'Bạn không phải thành viên của dự án này',
    'You are no longer a member of this project': 'Bạn không còn là thành viên của dự án này',
    'You do not have permission to perform this action in this project':
      'Bạn không có quyền thực hiện chức năng này trong dự án',
    'The project is closed and read-only': 'Dự án đã đóng và chỉ cho phép xem',
    'The object no longer exists': 'Đối tượng không còn tồn tại',
    'Task not found': 'Không tìm thấy công việc',
    'Comment not found': 'Không tìm thấy bình luận',
    'Label not found': 'Không tìm thấy nhãn',
    'Document not found': 'Không tìm thấy tài liệu',
    'Requirement not found': 'Không tìm thấy yêu cầu',
    'Evidence not found': 'Không tìm thấy minh chứng',
    'Checklist item not found': 'Không tìm thấy mục checklist',
  };
  if (exact[msg]) return exact[msg];
  if (msg.includes('must be an email')) return 'Email không đúng định dạng';
  if (msg.includes('should not be empty')) return 'Vui lòng không để trống trường bắt buộc';
  if (msg.includes('should not exist')) return 'Yêu cầu chứa trường dữ liệu không được phép';
  if (msg.includes('must be longer than or equal to')) {
    const match = msg.match(/must be longer than or equal to (\d+)/);
    return `Độ dài tối thiểu phải từ ${match ? match[1] : '1'} ký tự`;
  }
  if (msg.includes('must be shorter than or equal to')) {
    const match = msg.match(/must be shorter than or equal to (\d+)/);
    return `Độ dài tối đa không quá ${match ? match[1] : ''} ký tự`;
  }
  if (msg.includes('must be a string')) return 'Dữ liệu nhập vào phải là chuỗi ký tự';
  if (msg.includes('must be a boolean')) return 'Dữ liệu nhập vào phải là giá trị đúng/sai';
  if (msg.includes('must be an integer') || msg.includes('must be a number')) {
    return 'Dữ liệu nhập vào phải là số hợp lệ';
  }
  if (msg.includes('must be an array')) return 'Dữ liệu nhập vào phải là danh sách hợp lệ';
  if (msg.includes('must be one of the following values')) {
    return 'Giá trị lựa chọn không hợp lệ';
  }
  if (msg.includes('must be a valid ISO 8601 date string')) {
    return 'Định dạng thời gian không hợp lệ';
  }
  if (msg.includes('timed out')) return 'Dịch vụ phản hồi quá thời gian quy định';
  if (msg.includes('is unavailable')) return 'Dịch vụ hiện không khả dụng, vui lòng thử lại sau';
  if (msg.startsWith('Cannot ')) return 'Không tìm thấy đường dẫn yêu cầu';
  return msg;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    if (response.headersSent) {
      return;
    }

    const { status, message, detail } = this.resolve(exception);
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.originalUrl} - ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ApiErrorResponse = {
      status,
      success: false,
      message,
      ...(detail !== undefined ? { detail } : {}),
    };
    response.status(status).json(body);
  }

  private resolve(exception: unknown): ResolvedError {
    if (exception instanceof HttpException) {
      const { message, detail } = this.readHttpError(exception);
      return {
        status: exception.getStatus(),
        message,
        ...(detail !== undefined ? { detail } : {}),
      };
    }
    if (
      exception instanceof MongoOperationTimeoutError ||
      (exception instanceof MongoServerError &&
        [50, 262].includes(Number(exception.code)))
    ) {
      return {
        status: HttpStatus.GATEWAY_TIMEOUT,
        message: 'Truy vấn cơ sở dữ liệu quá thời gian quy định',
      };
    }
    if (
      exception instanceof MongoNetworkError ||
      exception instanceof MongoServerSelectionError
    ) {
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'Cơ sở dữ liệu hiện không khả dụng',
      };
    }
    if (hasStringProperty(exception, 'name') && exception.name === 'CastError') {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Mã định danh không hợp lệ',
      };
    }
    if (
      hasStringProperty(exception, 'name') &&
      exception.name === 'ValidationError'
    ) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: hasStringProperty(exception, 'message')
          ? translateErrorMessage(exception.message)
          : 'Dữ liệu đầu vào không hợp lệ',
      };
    }
    if (
      typeof exception === 'object' &&
      exception !== null &&
      'code' in exception &&
      exception.code === 11000
    ) {
      return {
        status: HttpStatus.CONFLICT,
        message: 'Tài nguyên đã tồn tại',
      };
    }
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Lỗi máy chủ nội bộ',
    };
  }

  private readHttpError(exception: HttpException): {
    message: string;
    detail?: unknown;
  } {
    const body = exception.getResponse();
    if (typeof body === 'string') {
      return { message: translateErrorMessage(body) };
    }
    if (typeof body === 'object' && body !== null) {
      const record = body as Record<string, unknown>;
      const rawMessage = record.message;
      let message = translateErrorMessage(exception.message);
      let detail: unknown = record.detail;

      if (Array.isArray(rawMessage)) {
        const translated = rawMessage.map((item) =>
          translateErrorMessage(String(item)),
        );
        message = translated.join(', ');
        detail = translated;
      } else if (typeof rawMessage === 'string') {
        message = translateErrorMessage(rawMessage);
      }

      const domainDetail: Record<string, unknown> = {};
      for (const key of [
        'code',
        'currentVersion',
        'blockers',
        'blockedByTaskIds',
        'completedDependentTaskIds',
      ] as const) {
        if (record[key] !== undefined) {
          domainDetail[key] = record[key];
        }
      }
      if (Object.keys(domainDetail).length > 0) {
        detail =
          detail !== undefined && typeof detail === 'object' && !Array.isArray(detail)
            ? { ...(detail as Record<string, unknown>), ...domainDetail }
            : domainDetail;
      }

      return { message, ...(detail !== undefined ? { detail } : {}) };
    }
    return { message: translateErrorMessage(exception.message) };
  }
}
