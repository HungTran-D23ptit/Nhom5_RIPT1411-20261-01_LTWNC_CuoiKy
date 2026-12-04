import type { PageParams } from 'src/features/shared/types/api';

export const ACTIVITY_SOURCES = ['WORKSPACE', 'WORK', 'ASSESSMENT'] as const;
export type ActivitySource = (typeof ACTIVITY_SOURCES)[number];

export const ACTIVITY_ENTITY_TYPES = [
  'PROJECT',
  'MEMBER',
  'REPORT',
  'TASK',
  'TASK_RESULT',
  'REQUIREMENT',
  'EVIDENCE',
  'DOCUMENT',
] as const;
export type ActivityEntityType = (typeof ACTIVITY_ENTITY_TYPES)[number];

export type ActivityMetadataValue = string | number | boolean | null;
export type ActivityMetadata = Record<string, ActivityMetadataValue>;

/** Mirrors activity-service `ActivityResponse`. */
export interface Activity {
  id: string;
  eventId: string;
  source: ActivitySource;
  projectId: string;
  actorId: string;
  actorName: string | null;
  action: string;
  entityType: ActivityEntityType;
  entityId: string;
  summary: string;
  metadata: ActivityMetadata;
  occurredAt: string;
  recordedAt: string;
}

/** Filters accepted by `GET /api/activities/projects/:projectId`. */
export interface ActivityQuery {
  action?: string;
  source?: ActivitySource;
  entityType?: ActivityEntityType;
  entityId?: string;
  actorId?: string;
  from?: string;
  to?: string;
}

export type ActivityListParams = ActivityQuery & PageParams;

export interface ActivityFilterState {
  actorId: string;
  action: string;
  from: string;
  to: string;
}

export function isActivitySource(value: unknown): value is ActivitySource {
  return typeof value === 'string' && (ACTIVITY_SOURCES as readonly string[]).includes(value);
}

export function isActivityEntityType(value: unknown): value is ActivityEntityType {
  return typeof value === 'string' && (ACTIVITY_ENTITY_TYPES as readonly string[]).includes(value);
}

export function isActivity(value: unknown): value is Activity {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.eventId === 'string' &&
    typeof v.projectId === 'string' &&
    typeof v.actorId === 'string' &&
    typeof v.action === 'string' &&
    typeof v.summary === 'string' &&
    isActivityEntityType(v.entityType) &&
    typeof v.occurredAt === 'string'
  );
}
