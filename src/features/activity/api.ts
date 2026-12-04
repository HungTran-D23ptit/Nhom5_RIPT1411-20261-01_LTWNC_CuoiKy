import axios from 'utils/axios';
import { unwrapData, type Paginated } from 'src/features/shared/types/api';
import type { Activity, ActivityListParams } from './types';

/** Drop empty strings/undefined so the BE validation pipe never sees blank enums. */
export function compactParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>;
}

export async function listActivities(
  projectId: string,
  params: ActivityListParams,
  signal?: AbortSignal,
): Promise<Paginated<Activity>> {
  const { data } = await axios.get<Paginated<Activity>>(
    `/api/activities/projects/${encodeURIComponent(projectId)}`,
    { params: compactParams(params), signal, skipToast: true },
  );
  return unwrapData(data);
}

export async function getActivity(
  projectId: string,
  activityId: string,
  signal?: AbortSignal,
): Promise<Activity> {
  const { data } = await axios.get<Activity>(
    `/api/activities/projects/${encodeURIComponent(projectId)}/${encodeURIComponent(activityId)}`,
    { signal, skipToast: true },
  );
  return unwrapData(data);
}
