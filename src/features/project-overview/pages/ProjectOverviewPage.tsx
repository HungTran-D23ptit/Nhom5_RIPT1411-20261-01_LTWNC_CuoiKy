import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { getMyProjectMembershipApi } from 'api/workspace.api';
import { useProject } from 'app/pages/projects/context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import { unwrapData } from 'src/features/shared/types/api';
import { isProjectRole, type ProjectRole } from 'src/features/shared/types/project';
import { AlertsSection } from '../components/AlertsSection';
import { DashboardSummary } from '../components/DashboardSummary';
import { ProjectAnalyticsCharts } from '../components/ProjectAnalyticsCharts';
import { ProjectHeaderCard } from '../components/ProjectHeaderCard';
import { RecentActivityCard } from '../components/RecentActivityCard';
import { SectionState } from '../components/SectionState';
import { useOverviewRequest } from '../hooks/useOverviewRequest';
import { useProjectDashboard } from '../hooks/useProjectDashboard';
import type { ProjectInfo, ProjectMember } from '../types';

interface Membership {
  role?: ProjectRole;
  projectStatus?: string;
}

interface OverviewProjectContext {
  activeProjectId: string;
  activeProject: ProjectInfo | null;
  members: ProjectMember[];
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
  hasProjectPermission?: (permission: string | string[]) => boolean;
  canCreateTasks: boolean;
  taskLifecycleRevision?: number;
  setIsCreateModalOpen: (open: boolean) => void;
}

function SelectedProjectOverview({ projectId }: { projectId: string }) {
  const {
    activeProject,
    members,
    columns = [],
    issues = [],
    hasProjectPermission,
    canCreateTasks,
    setIsCreateModalOpen,
    taskLifecycleRevision = 0,
  } = useProject() as OverviewProjectContext;
  const [refreshKey, setRefreshKey] = useState(0);
  const dataRefreshKey = refreshKey + taskLifecycleRevision;
  const loadAccess = useCallback(async (signal: AbortSignal): Promise<Membership> => {
    const { data } = await getMyProjectMembershipApi(projectId, {
      params: { includeProjectStatus: true, requireExistingProject: true },
      signal,
      skipToast: true,
    });
    const membership = unwrapData<Membership>(data);
    return { role: isProjectRole(membership?.role) ? membership.role : undefined, projectStatus: membership?.projectStatus };
  }, [projectId]);
  const access = useOverviewRequest(loadAccess, refreshKey);
  const dashboard = useProjectDashboard(projectId, dataRefreshKey);
  const role = access.data?.role;
  const status = access.data?.projectStatus ?? activeProject?.status;
  const canCreate = canCreateTasks && (role === 'OWNER' || role === 'MEMBER') && status === 'ACTIVE';
  const canReadAnalytics =
    typeof hasProjectPermission === 'function'
      ? hasProjectPermission(PROJECT_PERMISSION.ANALYTICS_READ)
      : true;

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:p-5 lg:p-6">
      <ProjectHeaderCard project={activeProject} memberCount={members.length} role={role} status={status}
        loading={!activeProject && access.isLoading} isRefreshing={dashboard.isLoading || access.isLoading}
        onRefresh={() => setRefreshKey((previous) => previous + 1)} />
      <DashboardSummary dashboard={dashboard} projectId={projectId} onCreate={canCreate ? () => setIsCreateModalOpen(true) : undefined} />
      {canReadAnalytics && !dashboard.error && (
        <ProjectAnalyticsCharts
          projectId={projectId}
          dashboard={dashboard.data}
          columns={columns}
          issues={issues}
          members={members}
          role={role}
        />
      )}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <AlertsSection projectId={projectId} members={members} isOwner={role === 'OWNER' && !access.isLoading}
          refreshKey={dataRefreshKey} reloadAccess={access.reload} />
        <RecentActivityCard projectId={projectId} members={members} isMember={Boolean(role)} isCheckingAccess={access.isLoading}
          accessError={!role ? access.error : null} refreshKey={dataRefreshKey} reloadAccess={access.reload} />
      </div>
    </div>
  );
}

export default function ProjectOverviewPage() {
  const { activeProjectId } = useProject() as OverviewProjectContext;
  if (!activeProjectId) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <SectionState status="empty" title="Chưa có dự án nào được chọn" message="Chọn một dự án để xem tổng quan."
          actions={<Link to="/projects/home" className="font-semibold text-blue-700 hover:underline dark:text-blue-300">Đi tới trang dự án</Link>} />
      </div>
    );
  }
  return <SelectedProjectOverview key={activeProjectId} projectId={activeProjectId} />;
}
