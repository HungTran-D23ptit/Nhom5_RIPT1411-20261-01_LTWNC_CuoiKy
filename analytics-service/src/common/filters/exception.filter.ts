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

function hasMessage(value: unknown): value is { message: unknown } {
  return typeof value === 'object' && value !== null && 'message' in value;
}

@Catch()
export class ResponseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ResponseExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const statusCode = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Internal server error';

    if (exception instanceof HttpException && statusCode !== HttpStatus.INTERNAL_SERVER_ERROR) {
      const body: unknown = exception.getResponse();
      message = exception.message;
      if (typeof body === 'string') {
        message = body;
      } else if (hasMessage(body)) {
        if (typeof body.message === 'string') {
          message = body.message;
        } else if (Array.isArray(body.message) && body.message.every(
          (item: unknown): item is string => typeof item === 'string',
        )) {
          message = body.message.join(', ');
        }
      }
    }

    if (statusCode === HttpStatus.INTERNAL_SERVER_ERROR) {
      // Keep diagnostics on the server, never in the public response.
      this.logger.error(
        `${request.method} ${request.path} - ${statusCode}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: IErrorResponse = {
      statusCode,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
    };

    response.status(statusCode).json(body);
  }
}
