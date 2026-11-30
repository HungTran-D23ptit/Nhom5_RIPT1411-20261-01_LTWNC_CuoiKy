import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { Response } from 'express';
import { Observable, map } from 'rxjs';
import { IApiResponse } from '../interfaces/response.interface';

const SUCCESS_MESSAGES: Readonly<Record<number, string>> = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No content',
  206: 'Partial content',
};

@Injectable()
export class ResponseInterceptor implements NestInterceptor<unknown, unknown> {
  intercept(context: ExecutionContext, next: CallHandler<unknown>): Observable<unknown> {
    const response = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      map((data: unknown): IApiResponse<unknown> | StreamableFile | undefined => {
        // File exports must remain binary; 204 responses must have no body.
        if (data instanceof StreamableFile) return data;
        if (response.statusCode === 204) return undefined;

        return {
          statusCode: response.statusCode,
          timestamp: new Date().toISOString(),
          message: SUCCESS_MESSAGES[response.statusCode] ?? 'Success',
          data: data ?? null,
        };
      }),
    );
  }
}
