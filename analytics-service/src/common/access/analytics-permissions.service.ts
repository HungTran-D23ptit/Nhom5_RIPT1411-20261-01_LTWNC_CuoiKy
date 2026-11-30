import { ForbiddenException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticatedUser } from '../auth/auth.types';
export const ANALYTICS_PERMISSIONS = ['analytics.view','report.create','report.read.all','report.read.own','report.read.shared','report.read.project','report.read.draft','report.update','report.delete','report.finalize','report.publish','report.export','report.share'] as const;
export type AnalyticsPermission = typeof ANALYTICS_PERMISSIONS[number];
export interface PermissionContext { permissions: readonly AnalyticsPermission[]; mode: 'development' | 'integrated'; }
// Replace this provider's implementation when Hung's effective-permissions contract exists.
// The roles catalog is NOT the current user's effective permissions.
@Injectable()
export class AnalyticsPermissionsService {
 constructor(private readonly config: ConfigService) {}
 async resolve(user: AuthenticatedUser, projectId: string): Promise<PermissionContext> {
  if (!user?.id) throw new ForbiddenException('Authenticated identity required');
  if (this.config.get('ANALYTICS_DEV_MODE') === true && this.config.get('NODE_ENV') === 'development') {
   if (projectId !== 'demo-analytics') throw new ForbiddenException('Development access is limited to demo-analytics');
   return {permissions: ANALYTICS_PERMISSIONS, mode:'development'};
  }
  throw new ServiceUnavailableException('Effective project permissions are not integrated yet');
 }
 async require(user: AuthenticatedUser, projectId: string, permission: AnalyticsPermission) {
  const context=await this.resolve(user,projectId);
  if (!context.permissions.includes(permission)) throw new ForbiddenException('Required permission: '+permission);
  return context;
 }
}
export function canReadReport(context: PermissionContext, userId: string, report: {type:string;status:string;subjectUserId?:string;viewerGrants?:string[]}) {
 const p=context.permissions;
 if(report.status!=='PUBLISHED'&&!p.includes('report.read.draft')) return false;
 return p.includes('report.read.all') || (report.type==='PROJECT'&&p.includes('report.read.project')) ||
  (report.type==='PERSONAL'&&((p.includes('report.read.own')&&report.subjectUserId===userId)||(p.includes('report.read.shared')&&report.viewerGrants?.includes(userId))));
}
