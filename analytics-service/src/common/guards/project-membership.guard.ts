import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { WorkspaceClient } from '../clients/workspace.client';

@Injectable()
export class ProjectMembershipGuard implements CanActivate {
  constructor(private readonly workspaceClient: WorkspaceClient) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const userId = request.headers['x-user-id'];
    const authorization = request.headers.authorization;
    if (
      typeof userId !== 'string' ||
      !userId ||
      !/^Bearer\s+\S+$/i.test(authorization ?? '')
    ) {
      throw new UnauthorizedException(
        'Authenticated user information is required',
      );
    }

    await this.workspaceClient.requireProjectMembership(
      request.params.projectId,
      userId,
      authorization,
    );
    return true;
  }
}
