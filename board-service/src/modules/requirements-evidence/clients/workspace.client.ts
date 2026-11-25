import {
  ForbiddenException,
  GatewayTimeoutException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { AxiosError, AxiosRequestConfig } from 'axios';
import { firstValueFrom } from 'rxjs';
import {
  isProjectRole,
  ProjectRole,
} from '../project-access.types';

export type EvidencePolicyMode =
  | 'OPTIONAL'
  | 'BEFORE_APPROVAL'
  | 'SUPPLEMENT_AFTER_APPROVAL';

export interface EvidencePolicy {
  mode: EvidencePolicyMode;
  supplementDeadlineHours?: number;
}

interface MembershipResponse {
  userId?: unknown;
  role?: unknown;
}

interface EvidencePolicyResponse {
  mode?: unknown;
  supplementDeadlineHours?: unknown;
}

interface ResponseEnvelope<T> {
  data?: T;
}

@Injectable()
export class WorkspaceClient {
  private readonly baseUrl = (
    process.env.WORKSPACE_SERVICE_URL || 'http://localhost:3001'
  ).replace(/\/+$/, '');

  constructor(private readonly httpService: HttpService) {}

  async getProjectRole(
    projectId: string,
    userId: string,
    authorization: string,
  ): Promise<ProjectRole> {
    const url = `${this.baseUrl}/projects/${encodeURIComponent(projectId)}/members/me`;
    const response = await this.get<MembershipResponse>(url, authorization, true);
    const membership = this.readEnvelope(response);
    if (typeof membership.userId !== 'string') {
      throw new ServiceUnavailableException(
        'Workspace response is missing the authenticated user ID',
      );
    }
    if (membership.userId !== userId) {
      throw new UnauthorizedException(
        'Gateway user ID does not match the authenticated Workspace user',
      );
    }
    const role = membership.role;
    const normalizedRole =
      typeof role === 'string' ? role.toUpperCase() : role;

    if (!isProjectRole(normalizedRole)) {
      throw new ServiceUnavailableException(
        'Workspace returned an invalid project membership role',
      );
    }
    return normalizedRole;
  }

  async getEvidencePolicy(
    projectId: string,
    authorization: string,
  ): Promise<EvidencePolicy> {
    const url = `${this.baseUrl}/projects/${encodeURIComponent(projectId)}/policies/evidence`;
    const response = await this.get<EvidencePolicyResponse>(
      url,
      authorization,
      false,
    );
    const policy = this.readEnvelope(response);

    if (
      policy.mode !== 'OPTIONAL' &&
      policy.mode !== 'BEFORE_APPROVAL' &&
      policy.mode !== 'SUPPLEMENT_AFTER_APPROVAL'
    ) {
      throw new ServiceUnavailableException(
        'Workspace returned an invalid evidence policy',
      );
    }

    if (
      policy.mode === 'SUPPLEMENT_AFTER_APPROVAL' &&
      (typeof policy.supplementDeadlineHours !== 'number' ||
        !Number.isFinite(policy.supplementDeadlineHours) ||
        policy.supplementDeadlineHours <= 0)
    ) {
      throw new ServiceUnavailableException(
        'Workspace evidence policy is missing a valid supplement deadline',
      );
    }

    return {
      mode: policy.mode,
      supplementDeadlineHours: policy.supplementDeadlineHours as
        | number
        | undefined,
    };
  }

  private async get<T>(
    url: string,
    authorization: string,
    membershipRequest: boolean,
  ): Promise<T> {
    const config: AxiosRequestConfig = {
      headers: { Authorization: authorization },
      timeout: 3000,
    };

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await firstValueFrom(
          this.httpService.get<T>(url, config),
        );
        return response.data;
      } catch (error: unknown) {
        if (this.shouldRetry(error) && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          continue;
        }
        this.throwWorkspaceError(error, membershipRequest);
      }
    }

    throw new ServiceUnavailableException(
      'Workspace service did not return a response',
    );
  }

  private readEnvelope<T>(response: T | ResponseEnvelope<T>): T {
    if (
      typeof response === 'object' &&
      response !== null &&
      'data' in response &&
      response.data !== undefined
    ) {
      return response.data;
    }
    return response as T;
  }

  private shouldRetry(error: unknown): boolean {
    if (!this.isAxiosError(error)) {
      return false;
    }
    return !error.response || error.response.status >= 500;
  }

  private throwWorkspaceError(
    error: unknown,
    membershipRequest: boolean,
  ): never {
    if (!this.isAxiosError(error)) {
      throw new ServiceUnavailableException(
        'Unable to communicate with Workspace service',
      );
    }

    const status = error.response?.status;
    if (status === 401) {
      throw new UnauthorizedException('Workspace rejected the access token');
    }
    if (status === 403 || (status === 404 && membershipRequest)) {
      throw new ForbiddenException(
        'You are not a member of this project',
      );
    }
    if (status === 404) {
      throw new ServiceUnavailableException(
        'Workspace evidence policy endpoint is not available',
      );
    }
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      throw new GatewayTimeoutException('Workspace service timed out');
    }
    throw new ServiceUnavailableException(
      'Workspace service is unavailable',
    );
  }

  private isAxiosError(error: unknown): error is AxiosError {
    return (
      typeof error === 'object' &&
      error !== null &&
      'isAxiosError' in error &&
      error.isAxiosError === true
    );
  }
}
