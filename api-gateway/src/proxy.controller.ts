import {
  Controller,
  All,
  Req,
  Res,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { HttpService } from '@nestjs/axios';
import { AxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from './auth/jwt-auth.guard';

@ApiTags('Microservices Proxy')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api')
export class ProxyController {
  private readonly authUrl: string;
  private readonly workspaceUrl: string;
  private readonly boardUrl: string;
  private readonly activityUrl: string;
  private readonly analyticsUrl: string;

  constructor(private readonly httpService: HttpService) {
    this.authUrl =
      process.env.AUTH_SERVICE_URL || 'http://localhost:9001';
    this.workspaceUrl =
      process.env.WORKSPACE_SERVICE_URL || 'http://localhost:3001';
    this.boardUrl = process.env.BOARD_SERVICE_URL || 'http://localhost:3002';
    this.activityUrl =
      process.env.ACTIVITY_SERVICE_URL || 'http://localhost:3003';
    this.analyticsUrl =
      process.env.ANALYTICS_SERVICE_URL || 'http://localhost:3004';
  }

  private resolveTarget(
    path: string,
  ): { base: string; targetPath: string } | null {
    if (path.startsWith('/api/auth') || path.startsWith('/api/user') || path.startsWith('/api/admin/user')) {
      return { base: this.authUrl, targetPath: path.replace('/api', '') };
    }
    if (path.startsWith('/api/workspaces')) {
      return { base: this.workspaceUrl, targetPath: path.replace('/api', '') };
    }
    if (path.startsWith('/api/boards') || path.startsWith('/api/tasks')) {
      return { base: this.boardUrl, targetPath: path.replace('/api', '') };
    }
    if (path.startsWith('/api/activities')) {
      return { base: this.activityUrl, targetPath: path.replace('/api', '') };
    }
    if (path.startsWith('/api/analytics')) {
      return { base: this.analyticsUrl, targetPath: path.replace('/api', '') };
    }
    return null;
  }

  @All('*')
  @ApiOperation({
    summary: 'Định tuyến request tới microservice đích và xác thực JWT token',
  })
  async forward(@Req() req: Request, @Res() res: Response) {
    const rawPath = req.originalUrl.split('?')[0];
    const resolved = this.resolveTarget(rawPath);

    if (!resolved) {
      return res.status(HttpStatus.NOT_FOUND).json({
        statusCode: HttpStatus.NOT_FOUND,
        message: `Đường dẫn ${req.method} ${rawPath} không tồn tại trên API Gateway`,
      });
    }

    const queryString = req.originalUrl.includes('?')
      ? req.originalUrl.substring(req.originalUrl.indexOf('?'))
      : '';
    const targetUrl = `${resolved.base}${resolved.targetPath}${queryString}`;

    const headers: Record<string, string> = {
      'content-type':
        (req.headers['content-type'] as string) || 'application/json',
    };

    if (req.headers['authorization']) {
      headers['authorization'] = req.headers['authorization'] as string;
    }
    if (req.headers['x-user-id']) {
      headers['x-user-id'] = req.headers['x-user-id'] as string;
    }
    if (req.headers['x-user-email']) {
      headers['x-user-email'] = req.headers['x-user-email'] as string;
    }
    if (req.headers['x-user-name']) {
      headers['x-user-name'] = req.headers['x-user-name'] as string;
    }
    if (req.headers['x-user-role']) {
      headers['x-user-role'] = req.headers['x-user-role'] as string;
    }

    try {
      const response = await firstValueFrom(
        this.httpService.request({
          method: req.method as any,
          url: targetUrl,
          headers,
          data: ['POST', 'PUT', 'PATCH'].includes(req.method)
            ? req.body
            : undefined,
          timeout: 5000,
        }),
      );

      return res.status(response.status).json(response.data);
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response) {
        return res
          .status(axiosError.response.status)
          .json(axiosError.response.data);
      }
      return res.status(HttpStatus.SERVICE_UNAVAILABLE).json({
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        message: `Dịch vụ tại ${resolved.base} hiện không khả dụng`,
      });
    }
  }
}
