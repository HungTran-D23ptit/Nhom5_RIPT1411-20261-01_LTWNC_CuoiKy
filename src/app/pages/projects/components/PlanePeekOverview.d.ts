import type { ReactNode } from 'react';

export interface PlanePeekOverviewProps {
  linkedTaskId?: string | null;
  onCloseLink?: () => void;
}

export function PlanePeekOverview(props?: PlanePeekOverviewProps): ReactNode;

