import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { MongoNetworkError, MongoOperationTimeoutError, MongoServerError, MongoServerSelectionError } from 'mongodb';
import { ApiErrorResponse } from '../interfaces/api-response.interface';

interface ResolvedError {
  statusCode: number;
  message: string;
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

    const { statusCode, message } = this.resolve(exception);
    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.originalUrl} - ${statusCode}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ApiErrorResponse = {
      statusCode,
      error: HttpStatus[statusCode] ?? 'ERROR',
      message,
      timestamp: new Date().toISOString(),
      path: request.originalUrl,
      method: request.method,
    };
    if (exception instanceof HttpException) {
      const details = exception.getResponse() as Partial<ApiErrorResponse>;
      for (const key of ['code', 'currentVersion', 'blockers', 'blockedByTaskIds', 'completedDependentTaskIds'] as const) {
        if (details[key] !== undefined) Object.assign(body, { [key]: details[key] });
      }
    }
    response.status(statusCode).json(body);
  }

  private resolve(exception: unknown): ResolvedError {
    if (exception instanceof HttpException) {
      return {
        statusCode: exception.getStatus(),
        message: this.readHttpMessage(exception),
      };
    }
    if (exception instanceof MongoOperationTimeoutError ||
        (exception instanceof MongoServerError && [50, 262].includes(Number(exception.code)))) {
      return { statusCode: HttpStatus.GATEWAY_TIMEOUT, message: 'The database operation timed out' };
    }
    if (exception instanceof MongoNetworkError || exception instanceof MongoServerSelectionError) {
      return { statusCode: HttpStatus.SERVICE_UNAVAILABLE, message: 'The database is unavailable' };
    }
    if (hasStringProperty(exception, 'name') && exception.name === 'CastError') {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'One of the identifiers is not valid',
      };
    }
    if (
      hasStringProperty(exception, 'name') &&
      exception.name === 'ValidationError'
    ) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: hasStringProperty(exception, 'message')
          ? exception.message
          : 'Validation failed',
      };
    }
    if (
      typeof exception === 'object' &&
      exception !== null &&
      'code' in exception &&
      exception.code === 11000
    ) {
      return {
        statusCode: HttpStatus.CONFLICT,
        message: 'The resource already exists',
      };
    }
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
  }

  private readHttpMessage(exception: HttpException): string {
    const body = exception.getResponse();
    if (typeof body === 'string') {
      return body;
    }
    if (typeof body === 'object' && body !== null && 'message' in body) {
      const message = body.message;
      if (Array.isArray(message)) {
        return message.join(', ');
      }
      if (typeof message === 'string') {
        return message;
      }
    }
    return exception.message;
  }
}
