import {
  ForbiddenException,
  GatewayTimeoutException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, mongo, Types } from 'mongoose';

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

interface ProjectRecord {
  _id: string | Types.ObjectId;
  status?: string;
  deletedAt?: Date | null;
}

@Injectable()
export class ProjectMembershipService {
  private readonly authUrl = (process.env.AUTH_SERVICE_URL || 'http://localhost:9001')
    .replace(/\/+$/, '');

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async getMyMembership(
    projectId: string,
    authorization: string | undefined,
    includeProjectStatus = false,
    requireExistingProject = false,
  ) {
    const userId = await this.getAuthenticatedUserId(authorization);
    const role = await this.getActiveRole(projectId, userId);
    if (!includeProjectStatus && !requireExistingProject) return { userId, role };

    const project = await this.getProject(projectId);
    if (requireExistingProject && !project) {
      throw new ForbiddenException('You cannot access this project');
    }
    if (!includeProjectStatus) return { userId, role };
    if (project && (typeof project.status !== 'string' || !project.status.trim())) {
      throw new ServiceUnavailableException('Project status has not been configured');
    }
    return { userId, role, projectStatus: project?.status ?? null };
  }

  async getMyProjects(authorization: string | undefined, workspaceId?: string) {
    const userId = await this.getAuthenticatedUserId(authorization);
    const projects = await this.connection.db.collection<ProjectMembership>('project_members')
      .aggregate<{ projectId: string }>([
        { $match: {
          userId: this.idFilter(userId),
          deletedAt: null,
          role: { $in: ['OWNER', 'MEMBER', 'VIEWER'] },
        } },
        { $set: {
          projectKeys: { $setDifference: [[
            '$projectId',
            { $toString: '$projectId' },
            { $convert: { input: '$projectId', to: 'objectId', onError: null } },
          ], [null]] },
        } },
        { $lookup: {
          from: 'projects',
          localField: 'projectKeys',
          foreignField: '_id',
          pipeline: [
            { $match: {
              deletedAt: null,
              ...(workspaceId !== undefined && { workspaceId: this.idFilter(workspaceId) }),
            } },
            { $project: { _id: 1 } },
          ],
          as: 'projects',
        } },
        { $unwind: '$projects' },
        { $group: { _id: '$projects._id' } },
        { $project: { _id: 0, projectId: { $toString: '$_id' } } },
      ], { maxTimeMS: 500 }).toArray().catch((error: unknown) => this.throwProjectLookupError(error));
    return { userId, projectIds: projects.map(({ projectId }) => projectId) };
  }

  private getProject(projectId: string) {
    return this.connection.db.collection<ProjectRecord>('projects').findOne(
      { _id: this.idFilter(projectId), deletedAt: null },
      { projection: { status: 1 }, maxTimeMS: 500 },
    ).catch((error: unknown) => this.throwProjectLookupError(error));
  }

  private throwProjectLookupError(error: unknown): never {
    if (error instanceof mongo.MongoOperationTimeoutError ||
        (error instanceof mongo.MongoServerError && [50, 262].includes(Number(error.code)))) {
      throw new GatewayTimeoutException('Project lookup timed out');
    }
    throw new ServiceUnavailableException('Project lookup is unavailable');
  }

  async getMember(projectId: string, targetUserId: string, authorization: string | undefined) {
    const caller = await this.getMyMembership(projectId, authorization);
    if (caller.role !== 'OWNER') {
      throw new ForbiddenException('Only a project Owner can look up another member');
    }
    return { userId: targetUserId, role: await this.getActiveRole(projectId, targetUserId) };
  }

  async getMembers(projectId: string, authorization: string | undefined) {
    const caller = await this.getMyMembership(projectId, authorization, false, true);
    if (caller.role !== 'OWNER') {
      throw new ForbiddenException('Only a project Owner can list project memberships');
    }
    const memberships = await this.connection.db.collection<ProjectMembership>('project_members')
      .find({
        projectId: this.idFilter(projectId),
        deletedAt: null,
        role: { $in: ['OWNER', 'MEMBER', 'VIEWER'] },
      }, { projection: { userId: 1, role: 1 }, maxTimeMS: 500 })
      .sort({ _id: 1 })
      .toArray()
      .catch((error: unknown) => this.throwProjectLookupError(error));
    const members = new Map<string, string>();
    for (const { userId, role } of memberships) {
      if (typeof userId !== 'string' && !(userId instanceof Types.ObjectId)) continue;
      const id = String(userId);
      const key = Types.ObjectId.isValid(id) ? id.toLowerCase() : id;
      if (key && !members.has(key)) members.set(key, role);
    }
    return { members: [...members].map(([userId, role]) => ({ userId, role })) };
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
      ).catch((error: unknown) => this.throwProjectLookupError(error));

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
