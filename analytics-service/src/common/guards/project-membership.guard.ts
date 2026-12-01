import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.types';
import { WorkspaceClient } from '../clients/workspace.client';

@Injectable()
export class ProjectMembershipGuard implements CanActivate {
  constructor(private readonly workspaceClient: WorkspaceClient) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawHeaderUserId = request.headers['x-user-id'];
    const headerUserId = typeof rawHeaderUserId === 'string' ? rawHeaderUserId.trim() : '';
    const verifiedUserId = request.user?.id ?? '';

    if (headerUserId && verifiedUserId && headerUserId !== verifiedUserId) {
      throw new UnauthorizedException('Gateway user ID does not match the authenticated user');
    }

    const userId = verifiedUserId || headerUserId;
    const authorization = request.headers.authorization;
    const projectId = request.params.projectId;
    if (
      !userId ||
      typeof projectId !== 'string' ||
      !projectId ||
      typeof authorization !== 'string' ||
      !/^Bearer\s+\S+$/i.test(authorization)
    ) {
      throw new UnauthorizedException(
        'Authenticated user information is required',
      );
    }

    request.projectRole = await this.workspaceClient.requireProjectMembership(
      projectId,
      userId,
      authorization,
    );
    return true;
  }
}
