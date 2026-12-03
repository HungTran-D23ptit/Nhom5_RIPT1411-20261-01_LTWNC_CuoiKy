/** Mirrors `ProjectRole` in board-service `common/access/project-access.types.ts`. */
export const PROJECT_ROLES = ['OWNER', 'MEMBER', 'VIEWER'] as const;

export type ProjectRole = (typeof PROJECT_ROLES)[number];

export type WritableProjectRole = Exclude<ProjectRole, 'VIEWER'>;

export function isProjectRole(value: unknown): value is ProjectRole {
  return typeof value === 'string' && (PROJECT_ROLES as readonly string[]).includes(value);
}

export const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  OWNER: 'Chủ dự án',
  MEMBER: 'Thành viên',
  VIEWER: 'Người xem',
};

export interface MyProjects {
  userId: string;
  projectIds: string[];
}

export function isMyProjects(value: unknown): value is MyProjects {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.userId === 'string' &&
    Array.isArray(record.projectIds) &&
    record.projectIds.every((id) => typeof id === 'string')
  );
}
