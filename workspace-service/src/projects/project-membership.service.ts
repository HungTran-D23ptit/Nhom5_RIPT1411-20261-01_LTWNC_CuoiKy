import {
  ForbiddenException,
  GatewayTimeoutException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';

interface AuthVerification {
  valid?: boolean;
  user?: { id?: string };
}

interface ProjectMembership {
  projectId: string | Types.ObjectId;
  userId: string | Types.ObjectId;
  role: string;
  deletedAt?: Date | null;
}

@Injectable()
export class ProjectMembershipService {
  private readonly authUrl = (process.env.AUTH_SERVICE_URL || 'http://localhost:9001')
    .replace(/\/+$/, '');

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async getMyMembership(projectId: string, authorization: string | undefined) {
    const userId = await this.getAuthenticatedUserId(authorization);
    return { userId, role: await this.getActiveRole(projectId, userId) };
  }

  async getMember(projectId: string, targetUserId: string, authorization: string | undefined) {
    const caller = await this.getMyMembership(projectId, authorization);
    if (caller.role !== 'OWNER') {
      throw new ForbiddenException('Only a project Owner can look up another member');
    }
    return { userId: targetUserId, role: await this.getActiveRole(projectId, targetUserId) };
  }

  async getEvidencePolicy(projectId: string, authorization: string | undefined) {
    await this.getMyMembership(projectId, authorization);
    const policy = await this.connection.db.collection('project_evidence_policies').findOne(
      { projectId: this.idFilter(projectId) },
      { projection: { _id: 0, mode: 1, supplementDeadlineHours: 1 }, maxTimeMS: 500 },
    );
    return policy ?? { mode: 'OPTIONAL' };
  }

  private async getActiveRole(projectId: string, userId: string) {
    const membership = await this.connection.db
      .collection<ProjectMembership>('project_members')
      .findOne(
        {
          projectId: this.idFilter(projectId),
          userId: this.idFilter(userId),
          deletedAt: null,
        },
        { projection: { _id: 0, role: 1 }, maxTimeMS: 500 },
      );

    const role = membership?.role;
    if (role !== 'OWNER' && role !== 'MEMBER' && role !== 'VIEWER') {
      throw new ForbiddenException('You are not a member of this project');
    }
    return role;
  }

  private async getAuthenticatedUserId(authorization: string | undefined): Promise<string> {
    if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
      throw new UnauthorizedException('A bearer access token is required');
    }

    const signal = AbortSignal.timeout(1000);
    let verification: AuthVerification;
    try {
      const response = await fetch(`${this.authUrl}/auth/verify`, {
        headers: { authorization },
        redirect: 'error',
        signal,
      });
      if (response.status === 401) {
        throw new UnauthorizedException('Auth rejected the access token');
      }
      if (!response.ok) {
        throw new ServiceUnavailableException('Auth service is unavailable');
      }
      const body: AuthVerification & { data?: AuthVerification } = await response.json();
      verification = body?.data ?? body;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (signal.aborted) {
        throw new GatewayTimeoutException('Auth service timed out');
      }
      throw new ServiceUnavailableException('Auth service is unavailable');
    }

    const userId = verification?.user?.id;
    if (verification?.valid !== true || typeof userId !== 'string' || !userId) {
      throw new ServiceUnavailableException('Auth returned an invalid verification response');
    }
    return userId;
  }

  private idFilter(value: string): { $in: (string | Types.ObjectId)[] } {
    return { $in: Types.ObjectId.isValid(value) ? [value, new Types.ObjectId(value)] : [value] };
  }
}
