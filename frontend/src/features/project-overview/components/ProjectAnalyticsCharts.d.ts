import type { ProjectMember } from '../types';

export interface ProjectAnalyticsChartsProps {
  projectId: string;
  columns?: Array<{ id: string; title: string; statusGroup?: string }>;
  issues?: Array<{
    id: string;
    columnId?: string;
    status?: string;
    priority?: string;
    dueDate?: string | null;
    createdAt?: string | null;
    assigneeId?: string | null;
    assigneeIds?: string[];
  }>;
  members?: ProjectMember[];
  role?: string;
}

export function ProjectAnalyticsCharts(props: ProjectAnalyticsChartsProps): JSX.Element | null;

