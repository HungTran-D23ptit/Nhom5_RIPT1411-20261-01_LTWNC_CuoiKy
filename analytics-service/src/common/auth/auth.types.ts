import { Request } from 'express';

export interface AuthenticatedUser {
  readonly id: string;
  // Account role from Auth, never a project role.
  readonly accountRole: string;
  /** Header Authorization gốc, để chuyển tiếp khi hỏi quyền dự án ở workspace. */
  readonly authorization?: string;
}

export type ProjectRole = 'OWNER' | 'MEMBER' | 'VIEWER';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  projectRole?: ProjectRole;
  projectPermissions?: string[];
}
