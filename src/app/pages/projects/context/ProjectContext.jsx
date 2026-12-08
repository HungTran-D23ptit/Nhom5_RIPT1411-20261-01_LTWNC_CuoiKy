import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useMatch } from 'react-router';
import { toast } from 'sonner';
import { useKanbanBoard } from 'src/features/kanban/hooks/useKanbanBoard';
import { useBoardRealtime } from 'src/features/kanban/hooks/useBoardRealtime';
import { useKanbanPermissions } from 'src/features/kanban/hooks/useKanbanPermissions';
import { useProjectTaskRows } from 'src/features/kanban/hooks/useProjectTaskRows';
import { useWorkTaskFilters } from 'src/features/kanban/hooks/useWorkTaskFilters';
import { useTaskPlacementAccess } from 'src/features/kanban/hooks/useTaskPlacementAccess';
import { kanbanErrorMessage, errorStatus, errorCode, taskPlacementErrorMessage } from 'src/features/kanban/errors';
import { taskCalendarDay } from 'src/features/kanban/constants';
import { isDependencyBlocked } from 'src/features/kanban/taskPlacement';
import { withIssueLabels } from 'src/features/kanban/mappers';
import { unwrapData } from 'src/features/shared/types/api';
import { fetchMyProjects } from 'src/features/shared/api/projects';
import { eligibleAssignees, normalizePriority, taskPermissions, validateTaskFields } from 'src/features/work-task/taskFields';
import { createTask } from 'src/features/work-task/taskRequests';
import { useProjectLabels } from 'src/features/work-task/useProjectLabels';
import { PROJECT_PROGRESS_ROUTE } from 'src/features/work-progress/progress';
import { useAuthContext } from 'app/contexts/auth/context';
import {
  getMyProjectMembershipApi,
  getProjectMembersApi,
  getProjectsApi,
  getWorkspacesApi,
} from 'api/workspace.api';
import {
  PROJECT_PERMISSION,
  checkProjectPermission,
  getDefaultPermissionsForRole,
} from 'constants/projectPermissions';
import { clearProjectRoleCache } from 'src/features/shared/hooks/useProjectRole';
import {
  assignProjectTaskApi,
  moveKanbanTaskApi,
  updateProjectTaskApi,
} from 'api/board.api';

const ProjectContext = createContext(null);
const EMPTY_LIST = [];
const MEMBERS_PENDING = { items: EMPTY_LIST, status: 'loading' };

const LEGACY_MOCK_STORAGE_KEYS = [
  'plane_columns',
  'plane_issues',
  'plane_pages',
  'plane_views',
  'plane_labels',
  'plane_project_meta',
  'plane_features',
];

const EMPTY_PROJECT_META = {
  name: 'Chưa chọn dự án',
  identifier: '',
  description: '',
  leadId: '',
  network: 'private',
};

export function ProjectProvider({ children }) {
  const { user: authUser, isAuthenticated } = useAuthContext();
  const { pathname } = useLocation();
  const kanbanRoute = useMatch('/projects/:projectId/kanban');
  const myTasksRoute = useMatch('/projects/:projectId/my-issues');
  const timelineRoute = useMatch('/projects/:projectId/timeline');
  const progressRoute = useMatch(PROJECT_PROGRESS_ROUTE);
  const routeProjectId = (kanbanRoute || myTasksRoute || timelineRoute || progressRoute)?.params.projectId;

  const [workspaceCatalog, setWorkspaceCatalog] = useState(null);
  const [myTasksRevision, setMyTasksRevision] = useState(0);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('');
  const [selectedProjectId, setActiveProjectIdState] = useState(
    () => localStorage.getItem('activeBackendProjectId') || '',
  );
  const [myProjectMembership, setMyProjectMembership] = useState(null);
  const [projectPermissionsLoading, setProjectPermissionsLoading] = useState(false);

  const requestedProjectId = routeProjectId || selectedProjectId;
  const activeProjectId = isAuthenticated ? requestedProjectId : '';
  const activeProjectRef = useRef(activeProjectId);
  activeProjectRef.current = activeProjectId;
  const workspaceRequest = useRef(null);
  const projectDataRequest = useRef(null);
  const [projectPeople, setProjectPeople] = useState(null);
  const [activities, setActivities] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [pages, setPages] = useState([]);
  const [projectMeta, setProjectMeta] = useState(EMPTY_PROJECT_META);

  const [activeModalIssue, setActiveModalIssue] = useState(null);
  const [taskDeletion, setTaskDeletion] = useState(null);
  const [taskLifecycle, setTaskLifecycle] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [createDefaultColumnId, setCreateDefaultColumnId] = useState('');

  const [peekMode, setPeekMode] = useState('side-peek');
  const [orderBy, setOrderBy] = useState('manual');
  const [displayProperties, setDisplayProperties] = useState({
    key: true,
    priority: true,
    assignee: true,
    dueDate: true,
    subtasks: true,
    labels: true,
    state: true,
  });

  useEffect(() => {
    LEGACY_MOCK_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  }, []);

  const currentUser = useMemo(() => {
    if (!authUser) {
      return {
        id: '',
        name: '',
        email: '',
        avatar: '',
        role: '',
      };
    }
    const resolvedName =
      authUser.name ||
      [authUser.firstName, authUser.lastName].filter(Boolean).join(' ').trim() ||
      (authUser.email ? authUser.email.split('@')[0] : '');

    return {
      id: authUser.id || authUser._id || '',
      name: resolvedName,
      email: authUser.email || '',
      avatar: authUser.avatar || '',
      role: authUser.role || '',
    };
  }, [authUser]);
  const activeUserRef = useRef(currentUser.id);
  activeUserRef.current = currentUser.id;
  const available = isAuthenticated && workspaceCatalog?.userId === currentUser.id ? workspaceCatalog : null;
  const workspaces = available?.workspaces ?? EMPTY_LIST;
  const projects = available?.projects ?? EMPTY_LIST;

  const people = projectPeople?.projectId === activeProjectId && projectPeople.userId === currentUser.id
    ? projectPeople : MEMBERS_PENDING;
  const members = people.items;
  const taskFilters = useWorkTaskFilters(activeProjectId, currentUser.id);
  const { filters, setFilters, filterCount, dueDateError, searchPending, query, listQuery, listPage, setListPage } = taskFilters;

  const setActiveProjectId = useCallback((projectId) => {
    const nextId = projectId || '';
    if (activeProjectRef.current !== nextId) {
      setActiveModalIssue(null);
      setTaskDeletion(null);
      setIsCreateModalOpen(false);
    }
    setActiveProjectIdState(nextId);
    if (nextId) {
      localStorage.setItem('activeBackendProjectId', nextId);
    } else {
      localStorage.removeItem('activeBackendProjectId');
    }
  }, []);

  const refreshWorkspaceData = useCallback(async () => {
    workspaceRequest.current?.abort();
    if (!isAuthenticated || !currentUser.id) {
      setWorkspaceCatalog(null);
      setActiveWorkspaceId('');
      setActiveProjectId('');
      setMyProjectMembership(null);
      setWorkspaceLoading(false);
      return;
    }

    const controller = new AbortController();
    workspaceRequest.current = controller;
    const options = { skipToast: true, signal: controller.signal };
    const isCurrent = () => !controller.signal.aborted && activeUserRef.current === currentUser.id;
    setWorkspaceLoading(true);
    try {
      const [wsRes, projRes] = await Promise.allSettled([
        getWorkspacesApi('', options),
        getProjectsApi({}, options),
      ]);
      if (!isCurrent()) return;
      const wsPayload = wsRes.status === 'fulfilled' ? unwrapData(wsRes.value.data) : [];
      let projectsPayload = [];
      let membershipOnly = false;
      if (projRes.status === 'fulfilled') {
        projectsPayload = unwrapData(projRes.value.data);
      } else {
        const status = errorStatus(projRes.reason);
        if (status !== 404 && !(status >= 500)) return;
        const { projectIds } = await fetchMyProjects(controller.signal);
        projectsPayload = projectIds.map((id) => ({ _id: id, name: id }));
        membershipOnly = true;
      }
      if (!isCurrent()) return;
      const wsList = Array.isArray(wsPayload) ? wsPayload : [];
      const projList = Array.isArray(projectsPayload) ? projectsPayload : [];

      setWorkspaceCatalog({ userId: currentUser.id, workspaces: wsList, projects: projList });

      const activeProj = projList.find((p) => p._id === activeProjectRef.current) || projList[0];
      setActiveProjectId(activeProj?._id || '');
      setActiveWorkspaceId((prev) => {
        if (membershipOnly) return '';
        if (activeProj?.workspaceId && wsList.some((w) => w._id === activeProj.workspaceId)) {
          return activeProj.workspaceId;
        }
        if (prev && wsList.some((w) => w._id === prev)) {
          return prev;
        }
        return wsList[0]?._id || '';
      });
    } catch {
      if (!isCurrent()) return;
      setWorkspaceCatalog(null);
    } finally {
      if (isCurrent()) setWorkspaceLoading(false);
    }
  }, [isAuthenticated, currentUser.id, setActiveProjectId]);

  useEffect(() => {
    refreshWorkspaceData();
    return () => workspaceRequest.current?.abort();
  }, [refreshWorkspaceData]);

  const activeProject = useMemo(
    () => projects.find((p) => p._id === activeProjectId) || null,
    [projects, activeProjectId],
  );

  useEffect(() => {
    if (routeProjectId && activeProject) setActiveProjectId(routeProjectId);
  }, [routeProjectId, activeProject, setActiveProjectId]);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w._id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId],
  );

  useEffect(() => {
    if (!activeProject) {
      setProjectMeta(EMPTY_PROJECT_META);
      return;
    }

    setProjectMeta({
      name: activeProject.name || '',
      identifier: activeProject.identifier || '',
      description: activeProject.description || '',
      leadId: activeProject.ownerId || '',
      network: activeProject.visibility || 'private',
    });

    if (activeProject.workspaceId) {
      setActiveWorkspaceId(activeProject.workspaceId);
    }
  }, [activeProject]);

  useEffect(() => { setTaskDeletion(null); }, [activeProjectId, currentUser.id]);

  const refreshMyProjectMembership = useCallback(async () => {
    if (!isAuthenticated || !activeProjectId) {
      setMyProjectMembership(null);
      setProjectPermissionsLoading(false);
      return null;
    }

    setProjectPermissionsLoading(true);
    try {
      const res = await getMyProjectMembershipApi(activeProjectId, {
        params: { includeProjectStatus: true },
        skipToast: true,
      });
      const payload = res?.data?.data || res?.data || null;
      if (payload && payload.role) {
        const resolvedPermissions = Array.isArray(payload.permissions)
          ? payload.permissions
          : getDefaultPermissionsForRole(payload.role);
        const normalized = {
          userId: payload.userId || '',
          role: payload.role,
          projectRoleId: payload.projectRoleId || null,
          roleName: payload.roleName || payload.role,
          roleCode: payload.roleCode || payload.role,
          permissions: resolvedPermissions,
          projectStatus: payload.projectStatus || null,
        };
        setMyProjectMembership(normalized);
        clearProjectRoleCache();
        return normalized;
      }
      setMyProjectMembership(null);
      return null;
    } catch {
      setMyProjectMembership(null);
      return null;
    } finally {
      setProjectPermissionsLoading(false);
    }
  }, [isAuthenticated, activeProjectId]);

  useEffect(() => {
    refreshMyProjectMembership();
  }, [refreshMyProjectMembership]);

  const projectRole = myProjectMembership?.role || null;
  const projectRoleName = myProjectMembership?.roleName || '';
  const projectRoleCode = myProjectMembership?.roleCode || '';
  const projectPermissions = useMemo(
    () => (Array.isArray(myProjectMembership?.permissions) ? myProjectMembership.permissions : []),
    [myProjectMembership],
  );
  const isProjectOwner = projectRole === 'OWNER';
  const isProjectClosed =
    activeProject?.status === 'CLOSED' || myProjectMembership?.projectStatus === 'CLOSED';

  const hasProjectPermission = useCallback(
    (required, mode = 'any') => {
      if (!activeProjectId || !myProjectMembership) return false;
      return checkProjectPermission(myProjectMembership.permissions, required, mode);
    },
    [activeProjectId, myProjectMembership],
  );

  const {
    labels, labelsStatus, labelsError, refreshLabels, saveLabel, removeLabel, lastRemovedLabel,
  } = useProjectLabels(activeProjectId, currentUser.id);
  const checklistScope = useMemo(() => ({ projectId: activeProjectId, userId: currentUser.id }), [activeProjectId, currentUser.id]);
  const latestChecklistScope = useRef(checklistScope);
  latestChecklistScope.current = checklistScope;
  const [checklistCache, setChecklistCache] = useState(null);
  const checklistProgressByTask = checklistCache?.scope === checklistScope ? checklistCache.entries : null;

  const rememberChecklist = useCallback((taskId, { progress, version }) => {
    if (latestChecklistScope.current !== checklistScope) return;
    setChecklistCache((previous) => {
      const scoped = previous?.scope === checklistScope ? previous.entries : new Map();
      if ((scoped.get(taskId)?.version ?? 0) >= version) return previous;
      return { scope: checklistScope, entries: new Map(scoped).set(taskId, { ...progress, version }) };
    });
  }, [checklistScope]);

  const {
    role, accessStatus, accessError, isOwner, isReadOnly, projectIsActive, canWriteTasks, canCreateTasks, canCommentTasks,
    canDeleteTasks, canReopenTasks, canManageColumns, canEditChecklist, canManageLabels, reloadAccess,
  } = useKanbanPermissions(
    activeProjectId, currentUser.id, activeProject?.status, Boolean(progressRoute),
  );
  const {
    boardIssues, setBoardIssues, columns, boardStatus, boardError, isRefreshing, boardRevision,
    columnMeta, unmappedTaskCount, refreshBoard: reloadBoard, loadMoreColumn, createColumn, renameColumn,
    reorderColumns, deleteColumnWithMove, isManagingColumns, isPlacingTask, optimisticTask, placeTask,
    canUndo, canRedo, undoMove: undoBoardMove, redoMove: redoBoardMove,
  } = useKanbanBoard(activeProjectId, canManageColumns, reloadAccess, currentUser.id);
  const refreshBoard = useCallback(() => {
    if (activeProjectRef.current !== activeProjectId || activeUserRef.current !== currentUser.id) return;
    setMyTasksRevision((revision) => revision + 1);
    return reloadBoard();
  }, [activeProjectId, currentUser.id, reloadBoard]);
  const handleRemoteBoardChange = useCallback((event) => {
    void refreshBoard();
    if (event?.actorName) {
      toast.info(`${event.actorName} vừa cập nhật bảng công việc.`);
    }
  }, [refreshBoard]);
  const { realtimeConnected } = useBoardRealtime({
    projectId: activeProjectId,
    currentUserId: currentUser.id,
    enabled: Boolean(activeProjectId) && boardStatus === 'success',
    onRemoteChange: handleRemoteBoardChange,
  });
  const openCreateModal = (open) => {
    if (!open || (canCreateTasks && projectIsActive)) setIsCreateModalOpen(open);
  };
  const { canPlaceTask, checkPlacementAccess } = useTaskPlacementAccess(activeProjectId, currentUser.id, role, canWriteTasks);

  const taskLifecycleRevision = taskLifecycle?.projectId === activeProjectId ? taskLifecycle.revision : 0;
  const taskDataRevision = boardRevision + taskLifecycleRevision;
  const isList = pathname === '/projects/list';
  const isKanban = pathname === '/projects' || pathname.endsWith('/kanban');
  const filteredBoard = isKanban && filterCount > 0;
  const waitingForFilters = Boolean(dueDateError || searchPending);
  const { taskRows, list, taskRowsLoading, taskRowsError, retryTaskRows, updateTaskRows } = useProjectTaskRows({
    projectId: activeProjectId, userId: currentUser.id, revision: taskDataRevision,
    enabled: (isList || filteredBoard) && !waitingForFilters,
    mode: isList ? 'list' : isKanban ? 'matches' : 'legacy',
    query: isList ? listQuery : isKanban ? query : '', page: listPage,
    priorities: isList || isKanban ? filters.priorities : EMPTY_LIST,
  });

  const lastListPage = list && Math.max(1, list.meta.totalPages);
  const listPageOutOfRange = lastListPage && listPage > lastListPage;
  useEffect(() => {
    if (listPageOutOfRange) setListPage(lastListPage);
  }, [lastListPage, listPageOutOfRange, setListPage]);

  const labelsById = useMemo(() => new Map(labels.map((label) => [label.id, label])), [labels]);
  const listIssues = useMemo(() => isList && taskRows ? taskRows.map((issue) => withIssueLabels(issue, labelsById)) : EMPTY_LIST,
    [isList, labelsById, taskRows]);
  const boardMatches = useMemo(() => {
    if (!filteredBoard || !taskRows) return null;
    const counts = new Map();
    const ids = new Set();
    const columnIds = new Set(columns.map(({ id }) => id));
    let unmapped = 0;
    for (const { id, columnId } of taskRows) {
      ids.add(id);
      if (columnIds.has(columnId)) counts.set(columnId, (counts.get(columnId) ?? 0) + 1);
      else unmapped++;
    }
    return { ids, counts, unmapped };
  }, [columns, filteredBoard, taskRows]);

  const issues = useMemo(() => {
    if (isKanban || !taskRows) return boardIssues.map((issue) => withIssueLabels(issue, labelsById));
    const cards = new Map(boardIssues.map((issue) => [issue.id, issue]));
    const rows = taskRows.map((row) => {
      const card = optimisticTask?.id === row.id ? optimisticTask : cards.get(row.id);
      cards.delete(row.id);
      return withIssueLabels(card && card.version >= row.version ? card : row, labelsById);
    });
    return isList ? [...rows, ...Array.from(cards.values(), (card) => withIssueLabels(card, labelsById))] : rows;
  }, [boardIssues, isKanban, isList, labelsById, optimisticTask, taskRows]);

  const setIssues = (update) => {
    setBoardIssues(update);
    updateTaskRows(update);
  };

  const refreshProjectMetadata = useCallback(async () => {
    if (!activeProjectId || activeProjectRef.current !== activeProjectId) return;
    projectDataRequest.current?.abort();
    const controller = new AbortController();
    projectDataRequest.current = controller;
    const options = { skipToast: true, signal: controller.signal };
    const scope = { projectId: activeProjectId, userId: currentUser.id };
    setProjectPeople((previous) => ({ ...scope, status: 'loading',
      items: previous?.projectId === activeProjectId && previous.userId === currentUser.id ? previous.items : EMPTY_LIST }));
    try {
      const response = await getProjectMembersApi(activeProjectId, options);
      if (controller.signal.aborted || activeProjectRef.current !== activeProjectId || activeUserRef.current !== currentUser.id) return;
      const data = unwrapData(response.data);
      const raw = Array.isArray(data) ? data : data?.members ?? [];
      setProjectPeople({
        ...scope, status: 'ready',
        items: raw.map((member) => ({
          id: member.userId || member.id || member._id,
          name: member.displayName || member.name || member.email || member.userId || '',
          email: member.email || '',
          role: member.role || '',
          roleName: member.roleName || member.role || '',
          avatar: member.avatar || '',
        })).filter(({ id }) => Boolean(id)),
      });
    } catch (error) {
      if (controller.signal.aborted || activeProjectRef.current !== activeProjectId || activeUserRef.current !== currentUser.id) return;
      setProjectPeople((previous) => ({ ...previous, status: 'error', items: [401, 403, 404].includes(errorStatus(error)) ? EMPTY_LIST : previous.items }));
    }
  }, [activeProjectId, currentUser.id]);

  const refreshActiveProjectData = useCallback(
    () =>
      Promise.all([
        refreshMyProjectMembership(),
        refreshProjectMetadata(),
        refreshLabels(),
        refreshBoard(),
      ]),
    [refreshMyProjectMembership, refreshProjectMetadata, refreshLabels, refreshBoard],
  );

  const reloadTaskAccess = useCallback(() => {
    reloadAccess();
    void refreshMyProjectMembership();
    void refreshProjectMetadata();
  }, [reloadAccess, refreshMyProjectMembership, refreshProjectMetadata]);
  const permissionsForTask = (issue) =>
    taskPermissions(issue, { role, currentUser, canWriteTasks, isReadOnly, isManagingColumns });

  useEffect(() => {
    refreshProjectMetadata();
    return () => projectDataRequest.current?.abort();
  }, [refreshProjectMetadata]);

  useEffect(() => {
    setCreateDefaultColumnId((prev) => columns.some((col) => col.id === prev)
      ? prev
      : columns.find((col) => col.statusGroup === 'TODO')?.id || '');
  }, [columns]);

  const createPage = (pageData) => {
    const newPage = {
      id: `pg-${Date.now()}`,
      title: pageData.title || 'Trang chưa đặt tên',
      content: pageData.content || '',
      icon: pageData.icon || '📄',
      isFavorite: false,
      isLocked: false,
      access: pageData.access || 'public',
      authorId: currentUser.id,
      authorName: currentUser.name,
      updatedAt: new Date().toISOString(),
    };
    setPages((prev) => [newPage, ...prev]);
    return newPage;
  };

  const updatePage = (pageId, updates) => {
    setPages((prev) =>
      prev.map((p) =>
        p.id === pageId ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p,
      ),
    );
  };

  const deletePage = (pageId) => {
    setPages((prev) => prev.filter((p) => p.id !== pageId));
  };

  const deleteLabel = async (labelId) => {
    if (!canManageLabels || !await removeLabel(labelId)) return false;
    setFilters((current) => ({ ...current, labels: current.labels.filter((id) => id !== labelId) }));
    setIssues((current) => current.map((issue) => issue.labelIds?.includes(labelId)
      ? { ...issue, labelIds: issue.labelIds.filter((id) => id !== labelId) } : issue));
    refreshTaskLifecycle(activeProjectId);
    return true;
  };

  const updateProjectMeta = (updates) => {
    setProjectMeta((prev) => ({ ...prev, ...updates }));
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (
        (e.key === 'c' || e.key === 'C') &&
        canCreateTasks && projectIsActive &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        if (hasProjectPermission(PROJECT_PERMISSION.TASK_CREATE) && !isProjectClosed) {
          e.preventDefault();
          setIsCreateModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [canCreateTasks, projectIsActive, hasProjectPermission, isProjectClosed]);

  const moveTask = (issueId, targetColumnId, placement) => {
    const task = issues.find(({ id }) => id === issueId);
    const target = columns.find(({ id }) => id === targetColumnId);
    if (!task || !target || (!placement && task.columnId === targetColumnId)) return;
    if (isReadOnly) { toast.error('Dự án đã đóng, chỉ được xem.'); return; }
    if (canPlaceTask(task) !== true) { toast.error('Bạn không có quyền di chuyển công việc này.'); return; }
    if (isDependencyBlocked(task, target, placement?.blocked)) {
      toast.error('Công việc còn tiền đề chưa hoàn thành.');
      return;
    }
    return placeTask(task, targetColumnId, placement?.beforeTaskId ?? null, {
      onError: (error) => {
        const showTask = ['TASK_DEPENDENCIES_UNMET', 'TASK_RESULT_SUBMISSION_REQUIRED', 'TASK_RESULT_REVIEW_REQUIRED', 'TASK_REOPEN_REQUIRED']
          .includes(errorCode(error));
        toast.error(taskPlacementErrorMessage(error), showTask ? {
          action: { label: 'Mở chi tiết', onClick: () => {
            if (activeProjectRef.current === activeProjectId) setActiveModalIssue(task);
          } },
        } : undefined);
      },
      onSaved: (saved, refreshed) => {
        setMyTasksRevision((revision) => revision + 1);
        updateTaskRows((rows) => rows.map((row) => row.id === saved.id && row.version <= saved.version ? { ...row, ...saved } : row));
        if (!refreshed) toast.warning('Đã lưu vị trí. Chưa tải lại được bảng.');
        else if (placement) toast.success(task.columnId === saved.columnId ? 'Đã đổi vị trí thẻ.' : `Đã chuyển thẻ đến ${target.title}.`);
        if (saved.version === task.version) return;
        setActivities((prev) => [{
          id: `act-${Date.now()}`,
          actorName: currentUser.name,
          action: task.columnId === saved.columnId ? 'đã đổi vị trí trong cột' : `đã chuyển sang ${target.title}`,
          target: `${task.key}: ${task.title}`,
          time: 'Vừa xong',
        }, ...prev]);
      },
    });
  };

  const undoMove = useCallback(() => {
    if (isReadOnly) { toast.error('Dự án đã đóng, chỉ được xem.'); return; }
    return undoBoardMove({
      onError: (error) => { toast.error(taskPlacementErrorMessage(error)); },
      onSaved: (saved, refreshed) => {
        setMyTasksRevision((revision) => revision + 1);
        updateTaskRows((rows) => rows.map((row) => row.id === saved.id && row.version <= saved.version ? { ...row, ...saved } : row));
        toast.success(refreshed ? 'Đã hoàn tác di chuyển thẻ.' : 'Đã hoàn tác di chuyển thẻ. Chưa tải lại được bảng.');
      },
    });
  }, [isReadOnly, undoBoardMove, updateTaskRows]);

  const redoMove = useCallback(() => {
    if (isReadOnly) { toast.error('Dự án đã đóng, chỉ được xem.'); return; }
    return redoBoardMove({
      onError: (error) => { toast.error(taskPlacementErrorMessage(error)); },
      onSaved: (saved, refreshed) => {
        setMyTasksRevision((revision) => revision + 1);
        updateTaskRows((rows) => rows.map((row) => row.id === saved.id && row.version <= saved.version ? { ...row, ...saved } : row));
        toast.success(refreshed ? 'Đã làm lại di chuyển thẻ.' : 'Đã làm lại di chuyển thẻ. Chưa tải lại được bảng.');
      },
    });
  }, [isReadOnly, redoBoardMove, updateTaskRows]);

  const createIssue = async (data) => {
    if (activeProjectId) {
      if (!canCreateTasks || isManagingColumns) return null;
      const startDate = data.startDate || taskCalendarDay();
      const fields = { ...data, description: data.description ?? '', priority: normalizePriority(data.priority), startDate, assigneeId: data.assigneeId || currentUser.id };
      const invalid = Object.values(validateTaskFields(fields, true, true))[0];
      if (invalid) {
        toast.error(invalid);
        return null;
      }
      const { assigneeId } = fields;
      if (!isOwner && assigneeId !== currentUser.id) {
        toast.error('Thành viên chỉ có thể tạo công việc cho chính mình.');
        return null;
      }

      let task;
      try {
        task = await createTask(activeProjectId, fields);
      } catch {
        return null;
      }
      if (activeProjectRef.current !== activeProjectId) return task;

      const firstTodoColumn = columns.find((col) => col.statusGroup === 'TODO');
      const selectedColumn = columns.find((col) => col.id === data.columnId && col.statusGroup === 'TODO');
      const currentColumnId = task.columnId ?? firstTodoColumn?.id;
      if (selectedColumn && selectedColumn.id !== currentColumnId && activeProjectRef.current === activeProjectId) {
        try {
          const response = await moveKanbanTaskApi(activeProjectId, task.id, {
            version: task.version, targetColumnId: selectedColumn.id, beforeTaskId: null,
          });
          task = { ...task, ...unwrapData(response.data) };
        } catch (error) {
          toast.error(`Đã tạo công việc, nhưng chưa chuyển được sang cột ${selectedColumn.title}. ${kanbanErrorMessage(error)}`);
        }
      }
      await refreshBoard();
      return task;
    }

    const prefix = projectMeta.identifier || 'TASK';
    const nextNum = issues.length + 1;
    const newIssue = {
      id: `iss-${Date.now()}`,
      key: `${prefix}-${nextNum}`,
      title: data.title,
      description: data.description || '',
      columnId: data.columnId || columns[0]?.id || '',
      priority: data.priority || 'medium',
      assigneeId: data.assigneeId || currentUser.id || '',
      labels: data.labels || [],
      dueDate: data.dueDate || '',
      subtasks: data.subtasks || [],
      createdAt: new Date().toISOString(),
    };

    setIssues((prev) => [newIssue, ...prev]);
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        actorName: currentUser.name,
        action: 'đã tạo thẻ mới',
        target: `${newIssue.key}: ${newIssue.title}`,
        time: 'Vừa xong',
      },
      ...prev,
    ]);
    return newIssue;
  };

  const updateIssue = async (issueId, updates) => {
    const current = issues.find((item) => item.id === issueId);
    if (!activeProjectId || !permissionsForTask(current).editPriority || updates.priority === undefined) return;
    try {
      await updateProjectTaskApi(activeProjectId, issueId, { version: current.version, priority: normalizePriority(updates.priority) }, { skipToast: true });
    } catch (error) {
      toast.error(kanbanErrorMessage(error));
      if (errorStatus(error) === 403) reloadTaskAccess();
    }
    await refreshBoard();
  };

  const assignIssue = async (issueId, assigneeId) => {
    const issue = issues.find(({ id }) => id === issueId);
    if (!activeProjectId || !permissionsForTask(issue).assign || !eligibleAssignees(members).some(({ id }) => id === assigneeId)) return;
    try {
      await assignProjectTaskApi(activeProjectId, issueId, { assigneeId, version: issue.version });
    } catch (error) {
      if (activeProjectRef.current !== activeProjectId) return;
      toast.error(kanbanErrorMessage(error));
      if (errorStatus(error) === 403) reloadTaskAccess();
    }
    await refreshBoard();
  };

  const requestTaskDeletion = (tasks, { hasDetails = false, onDeleted } = {}) => {
    if (!activeProjectId || !canDeleteTasks || isManagingColumns || isPlacingTask) return;
    const subjects = [...new Map(tasks.map((task) => [task.id, task])).values()];
    if (!subjects.length) return;
    const userId = currentUser.id;
    setTaskDeletion((current) => current ?? {
      projectId: activeProjectId, userId, subjects, hasDetails, onDeleted,
      isCurrent: () => activeProjectRef.current === activeProjectId && activeUserRef.current === userId,
    });
  };

  const refreshTaskLifecycle = (projectId, deletedIds = []) => {
    if (activeProjectRef.current !== projectId || activeUserRef.current !== currentUser.id) return false;
    if (deletedIds.length) {
      const deleted = new Set(deletedIds);
      setIssues((current) => current.filter((task) => !deleted.has(task.id)));
      setActiveModalIssue((current) => current && deleted.has(current.id) ? null : current);
    }
    setTaskLifecycle((current) => ({ projectId, revision: (current?.revision ?? 0) + 1 }));
    void refreshBoard();
    return true;
  };

  const bulkUpdateIssues = async (issueIds, updates) => {
    for (const issueId of issueIds) {
      if (activeProjectRef.current !== activeProjectId) return;
      if (updates.columnId) await moveTask(issueId, updates.columnId);
      if (updates.assigneeId) await assignIssue(issueId, updates.assigneeId);
      if (updates.priority) await updateIssue(issueId, updates);
    }
  };

  const filteredIssues = useMemo(() => {
    if (isList) return listIssues;
    if (filteredBoard) return boardMatches ? issues.filter(({ id }) => boardMatches.ids.has(id)) : EMPTY_LIST;

    const columnStatuses = new Map(columns.map((column) => [column.id, column.statusGroup]));
    const term = filters.q.trim().toLowerCase();
    return issues.filter((issue) => (
      [issue.title, issue.key, issue.description].some((value) => value?.toLowerCase().includes(term)) &&
      (!filters.states.length || filters.states.includes(columnStatuses.get(issue.columnId) || issue.status)) &&
      (!filters.priorities.length || filters.priorities.includes(issue.priority)) &&
      (!filters.assignees.length || (issue.assigneeIds ?? [issue.assigneeId]).some((id) => filters.assignees.includes(id))) &&
      (!filters.labels.length || issue.labelIds?.some((id) => filters.labels.includes(id))) &&
      (!filters.dueFrom || issue.dueDate >= filters.dueFrom) &&
      (!filters.dueTo || (issue.dueDate && issue.dueDate <= filters.dueTo))
    )).sort((a, b) => {
      if (orderBy === 'priority') {
        const pWeights = { urgent: 4, high: 3, medium: 2, low: 1 };
        return (pWeights[b.priority] || 0) - (pWeights[a.priority] || 0);
      }
      if (orderBy === 'dueDate') {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }
      if (orderBy === 'created') {
        return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
      }
      return 0;
    });
  }, [boardMatches, columns, filteredBoard, filters, isList, issues, listIssues, orderBy]);

  const workItemTotal = isList ? list?.meta.total : filteredBoard ? boardMatches?.ids.size
    : isKanban && boardStatus === 'success'
      ? Object.values(columnMeta).reduce((sum, column) => sum + column.taskCount, unmappedTaskCount)
      : filteredIssues.length;

  return (
    <ProjectContext.Provider
      value={{
        workspaces,
        projects,
        workspaceLoading,
        activeWorkspaceId,
        setActiveWorkspaceId,
        activeWorkspace,
        activeProjectId,
        setActiveProjectId,
        activeProject,
        myProjectMembership,
        projectRole,
        projectRoleName,
        projectRoleCode,
        projectPermissions,
        isProjectOwner,
        isProjectClosed,
        projectPermissionsLoading,
        hasProjectPermission,
        refreshMyProjectMembership,
        refreshWorkspaceData,
        refreshActiveProjectData,
        columns,
        issues,
        filteredIssues,
        members,
        membersStatus: people.status,
        refreshProjectMetadata,
        activities,
        currentUser,
        taskFilters,
        myTasksRevision,
        workItemTotal,
        boardMatches,
        list,
        moveTask,
        createIssue,
        updateIssue,
        assignIssue,
        requestTaskDeletion,
        taskDeletion: taskDeletion?.projectId === activeProjectId && taskDeletion.userId === currentUser.id ? taskDeletion : null,
        closeTaskDeletion: () => setTaskDeletion(null),
        boardStatus,
        boardError,
        boardRevision,
        isRefreshing,
        columnMeta,
        unmappedTaskCount,
        refreshBoard,
        refreshTaskLifecycle,
        taskLifecycleRevision,
        taskDataRevision,
        loadMoreColumn,
        createColumn,
        renameColumn,
        reorderColumns,
        deleteColumnWithMove,
        isManagingColumns,
        isPlacingTask,
        canUndo,
        canRedo,
        undoMove,
        redoMove,
        realtimeConnected,
        isReadOnly,
        projectIsActive,
        role,
        accessStatus,
        accessError,
        permissionsForTask,
        canPlaceTask,
        checkPlacementAccess,
        reloadTaskAccess,
        canWriteTasks,
        canCreateTasks,
        canCommentTasks,
        canDeleteTasks,
        canReopenTasks,
        canManageColumns,
        canEditChecklist,
        canManageLabels,
        taskRowsLoading: taskRowsLoading || Boolean((isList || filteredBoard) && searchPending) || Boolean(listPageOutOfRange),
        taskRowsError,
        retryTaskRows,
        checklistProgressByTask,
        rememberChecklist,
        activeModalIssue,
        setActiveModalIssue,
        isCreateModalOpen,
        setIsCreateModalOpen: openCreateModal,
        isCommandPaletteOpen,
        setIsCommandPaletteOpen,
        sidebarCollapsed,
        setSidebarCollapsed,
        createDefaultColumnId,
        setCreateDefaultColumnId,
        bulkUpdateIssues,
        notifications,
        setNotifications,
        peekMode,
        setPeekMode,
        orderBy: filteredBoard ? 'manual' : orderBy,
        setOrderBy,
        displayProperties,
        setDisplayProperties,
        pages,
        setPages,
        createPage,
        updatePage,
        deletePage,
        labels,
        labelsStatus,
        labelsError,
        refreshLabels,
        saveLabel,
        deleteLabel,
        lastRemovedLabel,
        projectMeta,
        updateProjectMeta,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error('useProject must be used within ProjectProvider');
  }
  return ctx;
}
