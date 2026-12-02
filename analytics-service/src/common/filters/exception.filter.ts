import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { IErrorResponse } from '../interfaces/response.interface';

function hasMessage(value: unknown): value is { message: unknown; detail?: unknown } {
  return typeof value === 'object' && value !== null && 'message' in value;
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
    'Access token is invalid or revoked': 'Phiên đăng nhập không hợp lệ hoặc đã bị thu hồi',
    'Access token is invalid': 'Phiên đăng nhập không hợp lệ',
    'An access token is required': 'Vui lòng đăng nhập để tiếp tục',
    'A Bearer access token is required': 'Vui lòng đăng nhập để tiếp tục',
    'Gateway user ID does not match the authenticated user': 'Thông tin xác thực người dùng không khớp',
    'Workspace rejected the access token': 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn',
    'You are not a member of this project': 'Bạn không phải thành viên của dự án này',
    'Insufficient project permissions': 'Bạn không có quyền thực hiện chức năng này trong dự án',
    'Workspace service timed out': 'Dịch vụ workspace phản hồi quá thời gian quy định',
    'Workspace service is unavailable': 'Dịch vụ workspace hiện không khả dụng',
    'Board service timed out': 'Dịch vụ công việc phản hồi quá thời gian quy định',
    'Board service is unavailable': 'Dịch vụ công việc hiện không khả dụng',
    'Authentication service is unavailable': 'Dịch vụ xác thực hiện không khả dụng',
    'Board work database is unavailable': 'Nguồn dữ liệu công việc hiện không khả dụng',
    'Task analytics source returned invalid data': 'Dữ liệu phân tích từ nguồn công việc không hợp lệ',
  };
  if (exact[msg]) return exact[msg];
  if (msg.includes('should not be empty')) return 'Vui lòng không để trống trường bắt buộc';
  if (msg.includes('should not exist')) return 'Yêu cầu chứa trường dữ liệu không được phép';
  if (msg.includes('must be a string')) return 'Dữ liệu nhập vào phải là chuỗi ký tự';
  if (msg.includes('must be a boolean')) return 'Dữ liệu nhập vào phải là giá trị đúng/sai';
  if (msg.includes('must be an integer') || msg.includes('must be a number')) {
    return 'Dữ liệu nhập vào phải là số hợp lệ';
  }
  if (msg.includes('must be an array')) return 'Dữ liệu nhập vào phải là danh sách hợp lệ';
  if (msg.includes('must be one of the following values')) return 'Giá trị lựa chọn không hợp lệ';
  if (msg.includes('must be a valid ISO 8601 date string')) return 'Định dạng thời gian không hợp lệ';
  if (msg.includes('timed out')) return 'Dịch vụ phản hồi quá thời gian quy định';
  if (msg.includes('is unavailable')) return 'Dịch vụ hiện không khả dụng, vui lòng thử lại sau';
  if (msg.startsWith('Cannot ')) return 'Không tìm thấy đường dẫn yêu cầu';
  return msg;
}

@Catch()
export class ResponseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ResponseExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    if (response.headersSent) {
      return;
    }

    const status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Lỗi máy chủ nội bộ';
    let detail: unknown = undefined;

    if (exception instanceof HttpException && status !== HttpStatus.INTERNAL_SERVER_ERROR) {
      const body: unknown = exception.getResponse();
      message = translateErrorMessage(exception.message);
      if (typeof body === 'string') {
        message = translateErrorMessage(body);
      } else if (hasMessage(body)) {
        if (typeof body.message === 'string') {
          message = translateErrorMessage(body.message);
          detail = body.detail;
        } else if (Array.isArray(body.message) && body.message.every(
          (item: unknown): item is string => typeof item === 'string',
        )) {
          const translated = body.message.map((item) => translateErrorMessage(item));
          message = translated.join(', ');
          detail = translated;
        }
      }
    }

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.path} - ${status}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: IErrorResponse = {
      status,
      success: false,
      message,
      ...(detail !== undefined ? { detail } : {}),
    };

    response.status(status).json(body);
  }
}
