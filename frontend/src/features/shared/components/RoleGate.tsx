import type { ReactNode } from 'react';
import { checkProjectPermission } from 'constants/projectPermissions';
import { PROJECT_ROLE_LABELS, type ProjectRole } from '../types/project';

export interface RoleGateRenderArgs {
  allowed: boolean;
  reason: string | null;
}

export interface RoleGateProps {
  role: ProjectRole | null;
  allow?: readonly ProjectRole[];
  permissions?: readonly string[];
  requiredPermission?: string | readonly string[];
  permissionMode?: 'any' | 'all';
  children: ReactNode | ((args: RoleGateRenderArgs) => ReactNode);
  fallback?: ReactNode;
}

export function describeAllowedRoles(allow: readonly ProjectRole[]): string {
  return `Chỉ ${allow.map((r) => PROJECT_ROLE_LABELS[r]).join(' / ')} mới thực hiện được thao tác này`;
}

export function RoleGate({
  role,
  allow,
  permissions,
  requiredPermission,
  permissionMode = 'any',
  children,
  fallback = null,
}: RoleGateProps) {
  const hasGranularCheck = requiredPermission !== undefined && permissions !== undefined;
  const allowed = hasGranularCheck
    ? checkProjectPermission(permissions, requiredPermission, permissionMode)
    : role !== null && Array.isArray(allow) && allow.includes(role);

  const reason = allowed
    ? null
    : hasGranularCheck
      ? 'Vai trò của bạn chưa được cấp quyền thực hiện thao tác này'
      : Array.isArray(allow) && allow.length > 0
        ? describeAllowedRoles(allow)
        : 'Bạn không có quyền thực hiện thao tác này';

  if (typeof children === 'function') {
    return <>{children({ allowed, reason })}</>;
  }
  return <>{allowed ? children : fallback}</>;
}
