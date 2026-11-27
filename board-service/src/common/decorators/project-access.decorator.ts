import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ProjectAccessContext,
  ProjectAccessRequest,
} from '../access/project-access.types';

export const ProjectAccess = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ProjectAccessContext => {
    const request = context.switchToHttp().getRequest<
      Request & ProjectAccessRequest
    >();
    if (!request.projectAccess) {
      throw new UnauthorizedException('Project access context is missing');
    }
    return request.projectAccess;
  },
);
