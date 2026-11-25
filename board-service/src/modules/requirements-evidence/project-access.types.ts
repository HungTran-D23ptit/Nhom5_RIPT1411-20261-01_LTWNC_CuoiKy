export enum ProjectRole {
  OWNER = 'OWNER',
  MEMBER = 'MEMBER',
  VIEWER = 'VIEWER',
}

export interface ProjectAccessContext {
  userId: string;
  role: ProjectRole;
  authorization: string;
}

export interface ProjectAccessRequest {
  projectAccess?: ProjectAccessContext;
}

export function isProjectRole(value: unknown): value is ProjectRole {
  return (
    value === ProjectRole.OWNER ||
    value === ProjectRole.MEMBER ||
    value === ProjectRole.VIEWER
  );
}
