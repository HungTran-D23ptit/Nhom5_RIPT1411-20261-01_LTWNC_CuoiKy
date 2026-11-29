import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Internal server error';
    let detail: any = undefined;

    if (exception instanceof HttpException) {
      const res = exception.getResponse() as any;
      if (typeof res === 'object' && res !== null) {
        message = Array.isArray(res.message)
          ? res.message.join(', ')
          : res.message || exception.message;
        detail = res.detail || (Array.isArray(res.message) ? res.message : undefined);
      } else {
        message = exception.message;
      }
    }

    response.status(status).json({
      status,
      statusCode: status,
      success: false,
      message,
      ...(detail !== undefined ? { detail } : {}),
    });
  }
}

