import {
  CanActivate,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { WorkspaceClient } from '../clients/workspace.client';
import { ACTIVE_PROJECT_KEY } from '../decorators/active-project.decorator';
import { EXISTING_PROJECT_KEY } from '../decorators/project-access.decorator';
import { PROJECT_ROLES_KEY } from '../decorators/project-roles.decorator';
import {
  ProjectAccessContext,
  ProjectAccessRequest,
  ProjectRole,
} from '../access/project-access.types';

@Injectable()
export class ProjectMembershipGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly workspaceClient: WorkspaceClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<
      Request & ProjectAccessRequest
    >();
    const projectId = request.params.projectId;
    const userId = request.headers['x-user-id'];
    const authorization = request.headers.authorization;

    if (!projectId) {
      throw new ForbiddenException('Project ID is required');
    }
    if (typeof userId !== 'string' || userId.length === 0 || !authorization) {
      throw new UnauthorizedException(
        'Authenticated user information is required',
      );
    }

    const requiresActiveProject = this.reflector.getAllAndOverride<boolean>(
      ACTIVE_PROJECT_KEY,
      [context.getHandler(), context.getClass()],
    );
    const requiresExistingProject = this.reflector.getAllAndOverride<boolean>(
      EXISTING_PROJECT_KEY,
      [context.getHandler(), context.getClass()],
    );
    const membership = await this.workspaceClient.getProjectMembership(
      projectId,
      userId,
      authorization,
      requiresActiveProject,
      requiresExistingProject,
    );
    const { role, projectStatus } = membership;
    const allowedRoles = this.reflector.getAllAndOverride<ProjectRole[]>(
      PROJECT_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (allowedRoles?.length && !allowedRoles.includes(role)) {
      throw new ForbiddenException(
        'Your project role cannot perform this action',
      );
    }
    if (requiresActiveProject) {
      if (projectStatus === null) {
        throw new NotFoundException('Project was not found in Workspace');
      }
      if (projectStatus !== 'ACTIVE') {
        throw new ConflictException({
          code: 'PROJECT_NOT_ACTIVE',
          message: 'The project must be active',
        });
      }
    }

    const projectAccess: ProjectAccessContext = {
      userId: membership.userId,
      userName: this.readUserName(request.headers['x-user-name']),
      role,
      authorization,
    };
    request.projectAccess = projectAccess;
    return true;
  }

  private readUserName(value: string | string[] | undefined): string | null {
    if (typeof value !== 'string' || value.length === 0) {
      return null;
    }
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
}
