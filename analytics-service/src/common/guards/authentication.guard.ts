import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthClient } from '../auth/auth.client';
import { AuthenticatedRequest } from '../auth/auth.types';
import { PUBLIC_ROUTE } from '../decorators/public.decorator';

@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly auth: AuthClient) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [context.getHandler(), context.getClass()])) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    delete request.user;
    const match = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization ?? '');
    if (!match) throw new UnauthorizedException('A Bearer access token is required');
    // Identity headers and caller-supplied userId never establish identity.
    const verified = await this.auth.verify(match[1]);
    // Giữ token để hỏi quyền dự án ở workspace; không liệt kê (enumerable: false) để không bao giờ bị trả về trong JSON.
    request.user = Object.defineProperty({ ...verified }, 'authorization', {
      value: `Bearer ${match[1]}`,
      enumerable: false,
    });
    return true;
  }
}
