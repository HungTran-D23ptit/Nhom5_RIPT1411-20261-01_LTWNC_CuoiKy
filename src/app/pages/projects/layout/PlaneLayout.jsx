import { useEffect, useRef, useState } from 'react';
import { Outlet, NavLink, matchPath, useLocation, useMatch, useNavigate, useSearchParams } from 'react-router';
import { Bars3BottomLeftIcon, Bars3Icon, ChartBarIcon, Squares2X2Icon } from '@heroicons/react/24/outline';
import { toast } from 'sonner';
import { TaskDeleteDialog } from 'src/features/work-task/TaskDeleteDialog';
import { ProjectProvider, useProject } from '../context/ProjectContext';
import { ACTIVE_PROJECT_STORAGE_KEY } from 'src/features/evidence/constants';
import { useUnreadCount } from 'src/features/notifications/hooks/useUnreadCount';
import { PlaneIssueModal } from '../components/PlaneIssueModal';
import { PlanePeekOverview } from '../components/PlanePeekOverview';
import { PlaneCommandPalette } from '../components/PlaneCommandPalette';
import { PlaneShortcutsModal } from '../components/PlaneShortcutsModal';
import { PlaneDisplayPopover, PlaneFiltersPopover } from '../components/PlaneDisplayFiltersPopover';
import { PlaneDropdown } from '../components/PlaneDropdown';
import { PlaneLogo } from '../components/PlaneLogo';
import PlaneAvatar from '../components/PlaneAvatar';
import { useThemeContext } from 'app/contexts/theme/context';
import { useAuthContext } from 'app/contexts/auth/context';
import { hasPermission } from 'utils/helper';
import { PERMISSION } from 'utils/constains';
import {
  PROJECT_PERMISSION,
  PROJECT_SETTINGS_ANY_PERMISSIONS,
} from 'constants/projectPermissions';
import { APP_NAME } from 'constants/app.constant';
import { useDocumentTitle } from 'hooks';
import { MY_TASKS_PATH, myTasksPath, myTasksScopeParams } from 'src/features/my-tasks/myTasksQuery';
import { isTimelinePath, timelinePath } from 'src/features/work-timeline/timeline';
import { PROJECT_PROGRESS_ROUTE, canViewProjectProgress, projectProgressPath } from 'src/features/work-progress/progress';

function PlaneSidebar({ onProjectChange }) {
  const {
    workspaces,
    projects,
    activeWorkspaceId,
    setActiveWorkspaceId,
    activeProjectId,
    setActiveProjectId,
    setActiveModalIssue,
    canCreateTasks,
    projectIsActive,
    notifications,
    currentUser,
    role,
    setIsCreateModalOpen,
    setIsCommandPaletteOpen,
    setIsShortcutsOpen,
    projectMeta,
    features,
    hasProjectPermission,
    isProjectClosed,
  } = useProject();
  const { isDark, setThemeMode } = useThemeContext();
  const { user: authUser, logout } = useAuthContext();
  const location = useLocation();
  const navigate = useNavigate();
  const myTasksProject = useMatch('/projects/:projectId/my-issues');
  const isTimeline = isTimelinePath(location.pathname);
  const isProgress = Boolean(matchPath(PROJECT_PROGRESS_ROUTE, location.pathname));

  const workspaceOptions = workspaces.map((ws) => ({
    value: ws._id,
    label: ws.name,
    sublabel: `/${ws.slug} · ${(ws.memberIds || []).length} thành viên`,
    badge: (ws.slug || 'WS').slice(0, 4).toUpperCase(),
    icon: (
      <span className="w-6 h-6 rounded-lg bg-[#3f76ff] text-white flex items-center justify-center shrink-0 p-1">
        <PlaneLogo width="16" height="12" color="#ffffff" />
      </span>
    ),
  }));

  const workspaceProjects = activeWorkspaceId
    ? projects.filter((p) => p.workspaceId === activeWorkspaceId)
    : projects;

  const routeProjectMatch = location.pathname.match(
    /^\/projects\/([^/]+)\/(evidence|documents|activity)/,
  );
  const routeProjectId = routeProjectMatch?.[1] ?? null;
  const routeProjectSection = routeProjectMatch?.[2] ?? null;

  const isKanbanPath = /\/kanban$/.test(location.pathname);

  const selectProject = (id) => {
    setActiveProjectId(id);
    onProjectChange?.();
    if (id && routeProjectSection) {
      navigate(`/projects/${id}/${routeProjectSection}`);
      return;
    }
    if (isKanbanPath && location.pathname !== '/projects/kanban') navigate('/projects/kanban');
    if (myTasksProject && id !== myTasksProject.params.projectId) {
      const params = myTasksScopeParams(location.search);
      navigate({ pathname: myTasksPath(id), search: params.toString() });
    }
    if (isTimeline && timelinePath(id) !== location.pathname) {
      setActiveModalIssue(null);
      const params = new URLSearchParams(location.search);
      params.delete('task');
      params.delete('title');
      navigate({ pathname: timelinePath(id), search: params.toString() });
    }
    if (isProgress && id !== activeProjectId) {
      navigate(id ? projectProgressPath(id) : '/projects/home');
    }
  };

  const handleWorkspaceChange = (nextWsId) => {
    setActiveWorkspaceId(nextWsId);
    const firstProj = projects.find((p) => p.workspaceId === nextWsId);
    selectProject(firstProj?._id || '');
  };

  const canCreateTask =
    canCreateTasks &&
    projectIsActive &&
    hasProjectPermission(PROJECT_PERMISSION.TASK_CREATE) &&
    !isProjectClosed;
  const canReadOverview = hasProjectPermission(PROJECT_PERMISSION.PROJECT_READ);
  const canReadTask = hasProjectPermission(PROJECT_PERMISSION.TASK_READ);
  const canReadEvidence = hasProjectPermission([
    PROJECT_PERMISSION.TASK_READ,
    PROJECT_PERMISSION.EVIDENCE_SUBMIT,
    PROJECT_PERMISSION.EVIDENCE_REVIEW,
  ]);
  const canReadActivity = hasProjectPermission(PROJECT_PERMISSION.ACTIVITY_READ);
  const canReadRequirements = hasProjectPermission([
    PROJECT_PERMISSION.PROJECT_READ,
    PROJECT_PERMISSION.REQUIREMENT_MANAGE,
  ]);
  const canReadModules = hasProjectPermission([
    PROJECT_PERMISSION.TASK_READ,
    PROJECT_PERMISSION.PROJECT_READ,
  ]);
  const canReadDocument = hasProjectPermission(PROJECT_PERMISSION.DOCUMENT_READ);
  const canReadAnalytics = hasProjectPermission(PROJECT_PERMISSION.ANALYTICS_READ);
  const canReadReports = hasProjectPermission([
    PROJECT_PERMISSION.REPORT_READ,
    PROJECT_PERMISSION.REPORT_MANAGE,
  ]);
  const canListRole = hasPermission(authUser, [PERMISSION.LIST_ROLE]);
  const canListUser = hasPermission(authUser, [PERMISSION.LIST_USER]);
  const canOpenSettings = hasProjectPermission(PROJECT_SETTINGS_ANY_PERMISSIONS);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;
  const isWorkItemsActive =
    location.pathname === '/projects' ||
    isKanbanPath ||
    location.pathname === '/projects/list' ||
    location.pathname === '/projects/calendar' || isTimeline;
  const resolvedProjectId =
    routeProjectId || activeProjectId || localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY) || '';
  useEffect(() => {
    if (routeProjectId && routeProjectId !== activeProjectId) {
      setActiveProjectId(routeProjectId);
    }
    if (resolvedProjectId) {
      localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, resolvedProjectId);
    }
  }, [routeProjectId, activeProjectId, resolvedProjectId, setActiveProjectId]);
  const evidencePath = resolvedProjectId ? `/projects/${resolvedProjectId}/evidence` : '/projects/evidence';
  const documentsPath = resolvedProjectId ? `/projects/${resolvedProjectId}/documents` : '/projects/documents';
  const activityPath = resolvedProjectId ? `/projects/${resolvedProjectId}/activity` : '/projects/activity';
  const isEvidenceActive = location.pathname.includes('/evidence');
  const isDocumentsActive = location.pathname.includes('/documents') || location.pathname.includes('/pages');
  const isActivityActive = location.pathname.includes('/activity');
  const { unread: unreadCount } = useUnreadCount();
  const totalUnreadCount = unreadCount > 0 ? unreadCount : unreadNotificationsCount;


  return (
    <aside className="w-64 shrink-0 border-r border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#0c111d] flex flex-col justify-between select-none">
      <div className="overflow-y-auto">
        <div className="h-12 px-3 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#1e293b]">
          <PlaneDropdown
            value={activeWorkspaceId}
            onChange={handleWorkspaceChange}
            options={workspaceOptions}
            searchPlaceholder="Tìm workspace..."
            dropdownWidth="w-64"
            footerAction={{
              label: 'Quản lý workspace',
              onClick: () => navigate('/projects/home'),
            }}
            customTrigger={(selectedItem, isOpen) => (
              <div className="flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e] cursor-pointer transition-colors max-w-[190px]">
                <div className="flex items-center gap-2 min-w-0">
                  {selectedItem?.icon || (
                    <span className="w-6 h-6 rounded-lg bg-[#3f76ff] text-white flex items-center justify-center shrink-0 p-1">
                      <PlaneLogo width="16" height="12" color="#ffffff" />
                    </span>
                  )}
                  <div className="flex flex-col min-w-0 text-left">
                    <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] leading-tight truncate">
                      {selectedItem?.label || 'Chưa có workspace'}
                    </span>
                    <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] truncate">
                      {selectedItem ? selectedItem.sublabel : 'Nhấn để tạo mới'}
                    </span>
                  </div>
                </div>
                <svg
                  className={`w-3.5 h-3.5 text-[#64748b] transition-transform dark:text-[#94a3b8] shrink-0 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            )}
          />

          {canCreateTask && (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="h-6 w-6 rounded-md bg-[#e2e8f0] dark:bg-[#1e293b] flex items-center justify-center text-[#475569] dark:text-[#cbd5e1] hover:bg-[#cbd5e1] dark:hover:bg-[#334155] cursor-pointer transition-colors"
              title="Tạo nhanh thẻ mới (C)"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          )}
        </div>

        <div className="p-3">
          <button
            onClick={() => setIsCommandPaletteOpen(true)}
            className="w-full h-8 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] flex items-center justify-between text-xs text-[#64748b] dark:text-[#94a3b8] hover:border-[#cbd5e1] dark:hover:border-[#334155] cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Tìm kiếm nhanh...</span>
            </span>
            <kbd className="text-[10px] bg-[#f1f5f9] dark:bg-[#1e293b] text-[#64748b] dark:text-[#94a3b8] px-1.5 py-0.5 rounded font-mono">
              ⌘K
            </kbd>
          </button>
        </div>

        <div className="px-3 py-1 space-y-0.5">
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
            Không gian làm việc
          </div>

          <NavLink
            to="/projects/home"
            className={({ isActive }) =>
              `flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                  : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
              </svg>
              <span>Trang chủ & Dự án</span>
            </span>
          </NavLink>

          <NavLink
            to={MY_TASKS_PATH}
            className={({ isActive }) =>
              `flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                isActive || myTasksProject
                  ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                  : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Việc của tôi</span>
            </span>
          </NavLink>

          <NavLink
            to="/projects/notifications"
            className={({ isActive }) =>
              `flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                  : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
              </svg>
              <span>Thông báo</span>
            </span>
            {totalUnreadCount > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#3f76ff]/15 text-[#3f76ff]">
                {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
              </span>
            )}
          </NavLink>
        </div>

        <div className="mt-4 px-3">
          <div className="flex items-center justify-between px-2 mb-1.5 text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider">
            <span>Dự án</span>
            <span
              onClick={() => navigate('/projects/home')}
              title="Tạo hoặc quản lý dự án"
              className="cursor-pointer hover:text-[#0f172a] dark:hover:text-white"
            >
              +
            </span>
          </div>

          <div className="space-y-0.5">
            {workspaceProjects.length > 0 ? (
              <PlaneDropdown
                value={activeProjectId}
                onChange={selectProject}
                className="w-full"
                dropdownWidth="w-60"
                searchPlaceholder="Tìm dự án..."
                options={workspaceProjects.map((proj) => ({
                  value: proj._id,
                  label: proj.name,
                  sublabel: proj.description || undefined,
                  badge: proj.identifier,
                  icon: <span className="w-2.5 h-2.5 rounded-xs bg-[#3f76ff] shrink-0" />,
                }))}
                footerAction={{
                  label: 'Quản lý dự án',
                  onClick: () => navigate('/projects/home'),
                }}
                customTrigger={(selectedItem, isOpen) => (
                  <div className="w-full px-2.5 py-1.5 rounded-md bg-[#e2e8f0]/60 dark:bg-[#1e293b]/60 hover:bg-[#e2e8f0] dark:hover:bg-[#1e293b] flex items-center justify-between gap-2 cursor-pointer transition-colors">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#3f76ff] shrink-0" />
                      <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] truncate">
                        {selectedItem?.label || projectMeta.name}
                      </span>
                    </div>
                    <svg
                      className={`w-3.5 h-3.5 text-[#64748b] transition-transform dark:text-[#94a3b8] shrink-0 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                )}
              />
            ) : (
              <button
                type="button"
                onClick={() => navigate('/projects/home')}
                className="w-full px-2.5 py-1.5 rounded-md bg-[#e2e8f0]/60 dark:bg-[#1e293b]/60 flex items-center justify-between cursor-pointer text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#94a3b8] shrink-0" />
                  <span className="text-xs font-medium text-[#64748b] dark:text-[#94a3b8] truncate">
                    {projectMeta.name}
                  </span>
                </div>
              </button>
            )}

            <div className="pl-3 pt-1 space-y-0.5">
              {canReadOverview && (
                <NavLink
                  to="/projects/overview"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <Squares2X2Icon className="size-4 shrink-0" aria-hidden="true" />
                  Tổng quan
                </NavLink>
              )}

              {canReadTask && (
                <NavLink
                  to="/projects/kanban"
                  className={() =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isWorkItemsActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
                  </svg>
                  <span>Công việc (Work items)</span>
                </NavLink>
              )}

              {activeProjectId && canViewProjectProgress(role) && canReadTask && (
                <NavLink
                  to={projectProgressPath(activeProjectId)}
                  onClick={onProjectChange}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${isActive
                      ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                      : 'text-[#475569] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#131b2e]'}`
                  }
                >
                  <ChartBarIcon className="size-4 shrink-0" aria-hidden="true" />
                  Tiến độ
                </NavLink>
              )}

              {canReadEvidence && (
                <NavLink
                  to={evidencePath}
                  className={() =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isEvidenceActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm9.707 5.707a1 1 0 00-1.414-1.414L9 11.586 7.707 10.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Minh chứng</span>
                </NavLink>
              )}

              {canReadActivity && (
                <NavLink
                  to={activityPath}
                  className={() =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActivityActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Nhật ký</span>
                </NavLink>
              )}

              {canReadRequirements && (
                <NavLink
                  to="/projects/requirements"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm5.707 8.707a1 1 0 00-1.414-1.414L9 10.586l-.293-.293a1 1 0 00-1.414 1.414l1 1a1 1 0 001.414 0l2-2z" clipRule="evenodd" />
                  </svg>
                  <span>Yêu cầu dự án</span>
                </NavLink>
              )}

              {features.cycles && canReadTask && (
                <NavLink
                  to="/projects/cycles"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                  </svg>
                  <span>Chu kỳ (Cycles)</span>
                </NavLink>
              )}

              {features.modules && canReadModules && (
                <NavLink
                  to="/projects/modules"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M11 17a1 1 0 001.447.894l4-2A1 1 0 0017 15V9.236a1 1 0 00-1.447-.894l-4 2a1 1 0 00-.553.894V17zM15.211 6.276a1 1 0 000-1.788l-4.764-2.382a1 1 0 00-.894 0L4.789 4.488a1 1 0 000 1.788l4.764 2.382a1 1 0 00.894 0l4.764-2.382zM9 11.236l-4-2A1 1 0 003 9.236V15a1 1 0 00.553.894l4 2A1 1 0 009 17v-5.764z" />
                  </svg>
                  <span>Phân hệ (Modules)</span>
                </NavLink>
              )}

              {features.views && canReadTask && (
                <NavLink
                  to="/projects/views"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
                  </svg>
                  <span>Chế độ xem (Views)</span>
                </NavLink>
              )}

              {features.pages && canReadDocument && (
                <NavLink
                  to={documentsPath}
                  className={() =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isDocumentsActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                  </svg>
                  <span>Kho tài liệu</span>
                </NavLink>
              )}

              {features.analytics && canReadAnalytics && (
                <NavLink
                  to="/projects/analytics"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                  </svg>
                  <span>Phân tích</span>
                </NavLink>
              )}

              {canReadReports && (
                <NavLink
                  to="/projects/reports"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm2 10a1 1 0 10-2 0v3a1 1 0 102 0v-3zm2-3a1 1 0 011 1v5a1 1 0 11-2 0v-5a1 1 0 011-1zm4-1a1 1 0 10-2 0v7a1 1 0 102 0V8z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Báo cáo</span>
                </NavLink>
              )}

              {canOpenSettings && (
                <NavLink
                  to="/projects/settings"
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                  </svg>
                  <span>Cài đặt dự án</span>
                </NavLink>
              )}
            </div>
          </div>
        </div>

        {(canListRole || canListUser) && (
          <div className="mt-4 px-3 pb-3">
            <div className="px-2 mb-1.5 text-[10px] font-bold text-[#94a3b8] uppercase tracking-wider">
              Quản trị & Phân quyền
            </div>
            <div className="space-y-0.5">
              {canListRole && (
                <NavLink
                  to="/projects/roles"
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Vai trò & Phân quyền</span>
                </NavLink>
              )}

              {canListUser && (
                <NavLink
                  to="/projects/users"
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'text-[#475569] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e]'
                    }`
                  }
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                  </svg>
                  <span>Người dùng & Gán quyền</span>
                </NavLink>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-[#e2e8f0] dark:border-[#1e293b]">
        <div className="flex items-center justify-between p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e] cursor-pointer transition-colors">
          <NavLink
            to="/projects/profile"
            title="Xem hồ sơ cá nhân"
            className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
          >
            <div className="relative shrink-0">
              <PlaneAvatar
                user={currentUser}
                size="h-8 w-8"
                textSize="text-xs"
              />
              <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[#10b981] ring-1 ring-white dark:ring-[#0c111d]" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] truncate">
                {currentUser.name}
              </span>
              <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] truncate">
                {currentUser.email}
              </span>
            </div>
          </NavLink>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setIsShortcutsOpen(true)}
              title="Xem bảng phím tắt (?)"
              className="h-7 w-7 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white cursor-pointer transition-colors"
            >
              <kbd className="font-mono text-xs font-bold">?</kbd>
            </button>

            <button
              onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
              title={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className="h-7 w-7 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white cursor-pointer transition-colors"
            >
              {isDark ? (
                <svg className="w-3.5 h-3.5 text-[#f59e0b]" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5 text-[#64748b]" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                </svg>
              )}
            </button>

            <button
              onClick={logout}
              title="Đăng xuất khỏi hệ thống"
              className="h-7 w-7 rounded-md flex items-center justify-center text-[#ef4444] hover:bg-[#fee2e2] dark:hover:bg-[#450a0a] cursor-pointer transition-colors"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

function PlaneTopBar({ mobileMenu }) {
  const {
    activeWorkspace,
    activeProjectId,
    setActiveProjectId,
    canCreateTasks,
    projectIsActive,
    workItemTotal,
    taskFilters,
    setIsCreateModalOpen,
    setIsShortcutsOpen,
    projectMeta,
    hasProjectPermission,
    isProjectClosed,
  } = useProject();

  const { isDark, setThemeMode } = useThemeContext();
  const location = useLocation();
  const navigate = useNavigate();

  const p = location.pathname;
  const isGlobalMyTasks = p === MY_TASKS_PATH;
  const isMyTasks = p.endsWith('/my-issues');
  const isList = p === '/projects/list';
  const isKanban = p === '/projects' || p.endsWith('/kanban');
  const isTimeline = isTimelinePath(p);
  const isWorkItems = isKanban || isList || p === '/projects/calendar' || isTimeline;
  const openWorkView = (path) => {
    if (activeProjectId) setActiveProjectId(activeProjectId);
    navigate(path);
  };

  const getSubpathTitle = () => {
    if (isMyTasks) return 'Việc của tôi';
    if (matchPath(PROJECT_PROGRESS_ROUTE, p)) return 'Tiến độ';
    if (p === '/projects/overview') return 'Tổng quan';
    if (p.includes('/home')) return 'Trang chủ & Dự án';
    if (p.includes('/list')) return 'Công việc (List)';
    if (isTimeline) return 'Timeline';
    if (p.includes('/calendar')) return 'Công việc (Calendar)';
    if (p.includes('/kanban') || p === '/projects') return 'Công việc (Kanban)';
    if (p.includes('/requirements')) return 'Yêu cầu dự án';
    if (p.includes('/cycles')) return 'Chu kỳ (Cycles)';
    if (p.includes('/modules')) return 'Phân hệ (Modules)';
    if (p.includes('/views')) return 'Chế độ xem (Views)';
    if (p.includes('/documents') || p.includes('/pages')) return 'Kho tài liệu';
    if (p.includes('/reports')) return 'Báo cáo';
    if (p.includes('/analytics')) return 'Phân tích';
    if (p.includes('/roles')) return 'Vai trò & Phân quyền';
    if (p.includes('/users')) return 'Người dùng & Gán quyền';
    if (p.includes('/settings')) return 'Cài đặt dự án';
    if (p.includes('/profile')) return 'Hồ sơ cá nhân';
    if (p.includes('/evidence')) return 'Minh chứng';
    if (p.includes('/activity')) return 'Nhật ký';
    if (p.includes('/notifications')) return 'Thông báo';
    return 'Công việc';

  };

  const currentTitle = getSubpathTitle();
  useDocumentTitle(`${currentTitle} - ${APP_NAME}`);

  const getPrimaryButtonConfig = () => {
    if (
      (isWorkItems || isMyTasks) &&
      canCreateTasks &&
      projectIsActive &&
      hasProjectPermission(PROJECT_PERMISSION.TASK_CREATE) &&
      !isProjectClosed
    ) {
      return {
        label: isGlobalMyTasks ? 'Thêm việc trong dự án đang xem' : 'Thêm thẻ mới',
        action: () => setIsCreateModalOpen(true),
      };
    }
    return null;
  };

  const primaryBtn = getPrimaryButtonConfig();

  return (
    <header className="h-12 shrink-0 border-b border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] flex items-center justify-between px-4 select-none">
      <div className="flex items-center gap-2 min-w-0">
        {mobileMenu && (
          <button type="button" aria-label="Menu dự án" aria-expanded={mobileMenu.open} aria-controls="plane-project-sidebar"
            className="shrink-0 cursor-pointer rounded-md p-1 hover:bg-slate-100 md:hidden dark:hover:bg-slate-800" onClick={mobileMenu.toggle}>
            <Bars3Icon className="size-5" aria-hidden="true" />
          </button>
        )}
        <div className={`flex items-center gap-1.5 text-xs text-[#64748b] dark:text-[#94a3b8] truncate ${mobileMenu ? 'min-w-0' : 'shrink-0'}`}>
          {!isGlobalMyTasks && <>
            <span onClick={() => navigate('/projects/home')} className="hover:text-[#0f172a] dark:hover:text-white cursor-pointer">
              {activeWorkspace?.name || 'Workspace'}
            </span>
            <span>/</span>
            <span className="truncate font-medium text-[#0f172a] dark:text-[#f8fafc] cursor-pointer">{projectMeta.name}</span>
            <span>/</span>
          </>}
          <span className="font-semibold text-[#0f172a] dark:text-white">
            {getSubpathTitle()}
          </span>
          {workItemTotal !== undefined &&
            isWorkItems &&
            !isTimeline &&
            hasProjectPermission(PROJECT_PERMISSION.TASK_READ) && (
            <span className="ml-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#f1f5f9] text-[#475569] dark:bg-[#1e293b] dark:text-[#94a3b8]">
              {workItemTotal}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isWorkItems && (
          <div className="flex items-center p-0.5 rounded-md bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] shrink-0">
            <button
              type="button"
              onClick={() => openWorkView('/projects/list')}
              title="Dạng bảng (List)"
              className={`p-1.5 rounded text-xs transition-colors cursor-pointer ${
                p.includes('/list')
                  ? 'bg-white text-[#0f172a] shadow-xs dark:bg-[#0c111d] dark:text-[#f8fafc]'
                  : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc]'
              }`}
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => openWorkView('/projects/kanban')}
              title="Bảng Kanban"
              className={`p-1.5 rounded text-xs transition-colors cursor-pointer ${
                p.includes('/kanban') || p === '/projects'
                  ? 'bg-white text-[#0f172a] shadow-xs dark:bg-[#0c111d] dark:text-[#f8fafc]'
                  : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc]'
              }`}
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path d="M2 4.5A2.5 2.5 0 014.5 2h2A2.5 2.5 0 019 4.5v11A2.5 2.5 0 016.5 18h-2A2.5 2.5 0 012 15.5v-11zM11 4.5A2.5 2.5 0 0113.5 2h2a2.5 2.5 0 012.5 2.5v6a2.5 2.5 0 01-2.5 2.5h-2A2.5 2.5 0 0111 10.5v-6z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => openWorkView('/projects/calendar')}
              title="Lịch biểu (Calendar)"
              className={`p-1.5 rounded text-xs transition-colors cursor-pointer ${
                p.includes('/calendar')
                  ? 'bg-white text-[#0f172a] shadow-xs dark:bg-[#0c111d] dark:text-[#f8fafc]'
                  : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc]'
              }`}
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => { if (!isTimeline) openWorkView(timelinePath(activeProjectId)); }}
              title="Timeline công việc"
              aria-label="Timeline công việc"
              aria-current={isTimeline ? 'page' : undefined}
              className={`cursor-pointer rounded p-1.5 transition-colors ${isTimeline
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#0c111d] dark:text-slate-50'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-50'}`}
            >
              <Bars3BottomLeftIcon className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {isWorkItems && !isTimeline && (
          <>
            <div className="relative shrink-0 hidden md:block">
              <input
                type="search"
                aria-label="Tìm nhanh theo mã hoặc tên"
                maxLength={200}
                value={taskFilters.filters.q}
                onChange={(event) => {
                  const q = event.target.value;
                  taskFilters.setFilters((current) => ({ ...current, q }));
                }}
                placeholder="Mã hoặc tên…"
                className="w-28 lg:w-36 h-8 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] pl-7 pr-2 text-xs text-[#0f172a] dark:text-[#f8fafc] placeholder-[#94a3b8] focus:border-[#3f76ff] focus:outline-hidden transition-colors"
              />
              <svg
                className="w-3.5 h-3.5 absolute left-2 top-2.5 text-[#94a3b8] shrink-0"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                  clipRule="evenodd"
                />
              </svg>
            </div>

            <PlaneFiltersPopover />
            <PlaneDisplayPopover isList={isList} isKanban={isKanban} />
          </>
        )}

        <button
          onClick={() => setIsShortcutsOpen(true)}
          title="Xem danh sách phím tắt (?)"
          className="h-8 w-8 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] flex items-center justify-center text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors shrink-0"
        >
          <kbd className="font-mono font-bold text-xs">?</kbd>
        </button>

        <button
          onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
          title={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          className="h-8 w-8 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] flex items-center justify-center text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors shrink-0"
        >
          {isDark ? (
            <svg className="w-4 h-4 text-[#f59e0b]" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <svg className="w-4 h-4 text-[#64748b]" viewBox="0 0 20 20" fill="currentColor">
              <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
            </svg>
          )}
        </button>

        {primaryBtn && (
          <button
            onClick={primaryBtn.action}
            className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                clipRule="evenodd"
              />
            </svg>
            <span className="whitespace-nowrap">{primaryBtn.label}</span>
          </button>
        )}
      </div>
    </header>
  );
}

function PlaneLayoutInner() {
  const {
    isCreateModalOpen, canCreateTasks, projectIsActive, taskDeletion, closeTaskDeletion, canDeleteTasks, isManagingColumns, isPlacingTask,
    issues, reloadTaskAccess, refreshTaskLifecycle, refreshBoard,
  } = useProject();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const hasMobileMenu = pathname === '/projects/overview' || pathname.endsWith('/my-issues') ||
    isTimelinePath(pathname) || Boolean(matchPath(PROJECT_PROGRESS_ROUTE, pathname));
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const taskId = searchParams.get('task');

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const handleEscape = (event) => {
      if (event.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [mobileSidebarOpen]);

  const dismissTaskLink = () => {
    if (!taskId) return;
    if (pathname.endsWith('/my-issues') && state?.fromMyTasks) {
      navigate(-1);
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete('task');
    next.delete('title');
    setSearchParams(next, { replace: true });
  };
  const taskLink = useRef(null);
  taskLink.current = { taskId, dismiss: dismissTaskLink };

  const onTasksRemoved = (ids) => {
    if (!taskDeletion.isCurrent()) return;
    refreshTaskLifecycle(taskDeletion.projectId, ids);
    if (ids.includes(taskLink.current.taskId)) taskLink.current.dismiss();
    taskDeletion.onDeleted?.(ids);
    toast.success(ids.length === 1 ? 'Đã xóa công việc.' : `Đã xóa ${ids.length} công việc.`);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#f8fafc] dark:bg-[#0c111d] text-[#0f172a] dark:text-[#f8fafc] font-sans antialiased">
      {hasMobileMenu && mobileSidebarOpen && (
        <button type="button" aria-label="Đóng menu dự án" className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setMobileSidebarOpen(false)} />
      )}
      <div id="plane-project-sidebar" className={hasMobileMenu
        ? `${mobileSidebarOpen ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden'} md:static md:flex`
        : 'flex'}>
        <PlaneSidebar onProjectChange={() => setMobileSidebarOpen(false)} />
      </div>
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <PlaneTopBar mobileMenu={hasMobileMenu ? { open: mobileSidebarOpen, toggle: () => setMobileSidebarOpen((open) => !open) } : undefined} />
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>

      {isCreateModalOpen && canCreateTasks && projectIsActive ? <PlaneIssueModal onCreated={dismissTaskLink} /> : (
        <PlanePeekOverview linkedTaskId={taskId} onCloseLink={dismissTaskLink} />
      )}
      {taskDeletion && <TaskDeleteDialog key={taskDeletion.projectId} request={taskDeletion} issues={issues}
        disabled={!canDeleteTasks || isManagingColumns || isPlacingTask} onClose={closeTaskDeletion}
        onRemoved={onTasksRemoved} onAccessChanged={reloadTaskAccess} onRefresh={refreshBoard} />}
      <PlaneCommandPalette />
      <PlaneShortcutsModal />
    </div>
  );
}

export default function PlaneLayout() {
  return (
    <ProjectProvider>
      <PlaneLayoutInner />
    </ProjectProvider>
  );
}
