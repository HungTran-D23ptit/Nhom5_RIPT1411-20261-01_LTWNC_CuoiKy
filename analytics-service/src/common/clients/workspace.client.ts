import { HttpService } from '@nestjs/axios';
import {
  ForbiddenException,
  GatewayTimeoutException,
  Injectable,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { ProjectRole } from '../auth/auth.types';
import { withRetry } from '../http/resilient-request';

interface MembershipResponse {
  userId?: unknown;
  role?: unknown;
  permissions?: unknown;
}

type WorkspaceResponse = MembershipResponse & { data?: MembershipResponse };

@Injectable()
export class WorkspaceClient {
  private readonly baseUrl: string;

  constructor(
    private readonly httpService: HttpService,
    @Optional() configService?: ConfigService,
  ) {
    const rawUrl =
      configService?.get<string>('WORKSPACE_SERVICE_URL') ||
      process.env.WORKSPACE_SERVICE_URL ||
      'http://localhost:3001';
    this.baseUrl = rawUrl.replace(/\/+$/, '');
  }

  async requireProjectMembership(
    projectId: string,
    userId: string,
    authorization: string,
  ): Promise<ProjectRole> {
    const result = await this.getProjectMembership(
      projectId,
      userId,
      authorization,
    );
    return result.role;
  }

  async getProjectMembership(
    projectId: string,
    userId: string,
    authorization: string,
  ): Promise<{ role: ProjectRole; permissions: string[] }> {
    const url = `${this.baseUrl}/projects/${encodeURIComponent(projectId)}/members/me?requireExistingProject=true`;
    let body: WorkspaceResponse | null;
    try {
      const response = await withRetry(() =>
        firstValueFrom(
          this.httpService.get<WorkspaceResponse>(url, {
            headers: { authorization },
          }),
        ),
      );
      body = response.data;
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status;
        if (status === 401) {
          throw new UnauthorizedException('Workspace rejected the access token');
        }
        if (status === 403 || status === 404) {
          throw new ForbiddenException('You are not a member of this project');
        }
        if (
          status === 504 ||
          error.code === 'ECONNABORTED' ||
          error.code === 'ETIMEDOUT'
        ) {
          throw new GatewayTimeoutException('Workspace service timed out');
        }
      }
      throw new ServiceUnavailableException('Workspace service is unavailable');
    }

    const membership = body?.data ?? body;
    if (typeof membership?.userId !== 'string' || !membership.userId) {
      throw new ServiceUnavailableException(
        'Workspace returned an invalid membership',
      );
    }
    if (membership.userId !== userId) {
      throw new UnauthorizedException(
        'Gateway user ID does not match the authenticated user',
      );
    }

    const role =
      typeof membership.role === 'string' ? membership.role.toUpperCase() : '';
    if (role !== 'OWNER' && role !== 'MEMBER' && role !== 'VIEWER') {
      throw new ServiceUnavailableException(
        'Workspace returned an invalid membership role',
      );
    }
    const permissions = Array.isArray(membership.permissions)
      ? membership.permissions.filter((p): p is string => typeof p === 'string')
      : [];
    return { role, permissions };
  }
}
