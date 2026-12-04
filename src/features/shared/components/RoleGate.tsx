import type { ReactNode } from 'react';
import { PROJECT_ROLE_LABELS, type ProjectRole } from '../types/project';

export interface RoleGateRenderArgs {
  allowed: boolean;
  /** Human-readable reason to show on a locked control (tooltip / helper text). */
  reason: string | null;
}

export interface RoleGateProps {
  role: ProjectRole | null;
  allow: readonly ProjectRole[];
  /**
   * Render prop: receives `allowed` so callers can *lock* (disable + explain) instead of hiding.
   * Plain nodes are rendered only when allowed.
   */
  children: ReactNode | ((args: RoleGateRenderArgs) => ReactNode);
  fallback?: ReactNode;
}

export function describeAllowedRoles(allow: readonly ProjectRole[]): string {
  return `Chỉ ${allow.map((r) => PROJECT_ROLE_LABELS[r]).join(' / ')} mới thực hiện được thao tác này`;
}

/**
 * UI layer of the multi-layer RBAC: route → RoleGate → BE `@ProjectRoles` guard.
 * Render Props keeps one gate reusable for both "hide" and "lock" presentations.
 */
export function RoleGate({ role, allow, children, fallback = null }: RoleGateProps) {
  const allowed = role !== null && allow.includes(role);
  if (typeof children === 'function') {
    return <>{children({ allowed, reason: allowed ? null : describeAllowedRoles(allow) })}</>;
  }
  return <>{allowed ? children : fallback}</>;
}
