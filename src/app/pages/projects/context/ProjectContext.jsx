import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useMatch } from 'react-router';
import { toast } from 'sonner';
import { useKanbanBoard } from 'src/features/kanban/hooks/useKanbanBoard';
import { useKanbanPermissions } from 'src/features/kanban/hooks/useKanbanPermissions';
import { useProjectTaskRows } from 'src/features/kanban/hooks/useProjectTaskRows';
import { useTaskPlacementAccess } from 'src/features/kanban/hooks/useTaskPlacementAccess';
import { kanbanErrorMessage, errorStatus, errorCode, taskPlacementErrorMessage } from 'src/features/kanban/errors';
import { taskCalendarDay } from 'src/features/kanban/constants';
import { isDependencyBlocked } from 'src/features/kanban/taskPlacement';
import { withIssueLabels } from 'src/features/kanban/mappers';
import { unwrapData } from 'src/features/shared/types/api';
import { fetchMyProjects } from 'src/features/shared/api/projects';
import { eligibleAssignees, normalizePriority, taskPermissions, validateTaskFields } from 'src/features/work-task/taskFields';
import { createTask } from 'src/features/work-task/taskRequests';
import { useAuthContext } from 'app/contexts/auth/context';
import {
  getProjectMembersApi,
  getProjectsApi,
  getWorkspacesApi,
} from 'api/workspace.api';
import {
  assignProjectTaskApi,
  createProjectLabelApi,
  deleteProjectLabelApi,
  deleteProjectTaskApi,
  getProjectLabelsApi,
  moveKanbanTaskApi,
  updateProjectTaskApi,
} from 'api/board.api';

const ProjectContext = createContext(null);
const EMPTY_LIST = [];

const LEGACY_MOCK_STORAGE_KEYS = [
  'plane_columns',
  'plane_issues',
  'plane_pages',
  'plane_views',
  'plane_labels',
  'plane_project_meta',
  'plane_features',
];

const DEFAULT_FEATURES = {
  cycles: true,
  modules: true,
  views: true,
  pages: true,
  analytics: true,
};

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
  const routeProjectId = useMatch('/projects/:projectId/kanban')?.params.projectId;

  const [workspaces, setWorkspaces] = useState([]);
  const [projects, setProjects] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('');
  const [selectedProjectId, setActiveProjectIdState] = useState(
    () => localStorage.getItem('activeBackendProjectId') || '',
  );

  const requestedProjectId = routeProjectId || selectedProjectId;
  const activeProjectId = isAuthenticated ? requestedProjectId : '';
  const activeProjectRef = useRef(activeProjectId);
  activeProjectRef.current = activeProjectId;
  const projectDataRequest = useRef(null);
  const [projectPeople, setProjectPeople] = useState(null);
  const members = projectPeople?.projectId === activeProjectId ? projectPeople.members : EMPTY_LIST;
  const [activities, setActivities] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [modules, setModules] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [pages, setPages] = useState([]);
  const [views, setViews] = useState([]);
  const [projectLabels, setProjectLabels] = useState(null);
  const labels = projectLabels?.projectId === activeProjectId ? projectLabels.labels : EMPTY_LIST;
  const setLabels = (update) => setProjectLabels((prev) => ({
    projectId: activeProjectId,
    labels: typeof update === 'function' ? update(prev?.projectId === activeProjectId ? prev.labels : []) : update,
  }));
  const [projectMeta, setProjectMeta] = useState(EMPTY_PROJECT_META);
  const [features, setFeatures] = useState(DEFAULT_FEATURES);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState('all');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [selectedLabel, setSelectedLabel] = useState('all');

  const [activeModalIssue, setActiveModalIssue] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [createDefaultColumnId, setCreateDefaultColumnId] = useState('');
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  const [peekMode, setPeekMode] = useState('side-peek');
  const [groupBy, setGroupBy] = useState('state');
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

  const [activeFilters, setActiveFilters] = useState({
    states: [],
    priorities: [],
    assignees: [],
    labels: [],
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

  const setActiveProjectId = useCallback((projectId) => {
    const nextId = projectId || '';
    if (activeProjectRef.current !== nextId) {
      setActiveModalIssue(null);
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
    if (!isAuthenticated) {
      setWorkspaces([]);
      setProjects([]);
      setActiveWorkspaceId('');
      setActiveProjectId('');
      return;
    }

    try {
      const [wsRes, projRes] = await Promise.allSettled([
        getWorkspacesApi('', { skipToast: true }),
        getProjectsApi({}, { skipToast: true }),
      ]);
      const wsPayload = wsRes.status === 'fulfilled' ? unwrapData(wsRes.value.data) : [];
      let projectsPayload = [];
      if (projRes.status === 'fulfilled') {
        projectsPayload = unwrapData(projRes.value.data);
      } else if (errorStatus(projRes.reason) === 404) {
        const { projectIds } = await fetchMyProjects();
        projectsPayload = projectIds.map((id) => ({ _id: id, name: id }));
      } else {
        return;
      }
      const wsList = Array.isArray(wsPayload) ? wsPayload : [];
      const projList = Array.isArray(projectsPayload) ? projectsPayload : [];

      setWorkspaces(wsList);
      setProjects(projList);

      let resolvedProjectId = '';
      setActiveProjectIdState((prev) => {
        const stored = prev || localStorage.getItem('activeBackendProjectId') || '';
        const match = projList.find((p) => p._id === stored);
        resolvedProjectId = match ? match._id : projList[0]?._id || '';
        if (resolvedProjectId) {
          localStorage.setItem('activeBackendProjectId', resolvedProjectId);
        } else {
          localStorage.removeItem('activeBackendProjectId');
        }
        return resolvedProjectId;
      });

      const activeProj = projList.find((p) => p._id === resolvedProjectId) || projList[0];
      setActiveWorkspaceId((prev) => {
        if (activeProj?.workspaceId && wsList.some((w) => w._id === activeProj.workspaceId)) {
          return activeProj.workspaceId;
        }
        if (prev && wsList.some((w) => w._id === prev)) {
          return prev;
        }
        return wsList[0]?._id || '';
      });
    } catch {
      setWorkspaces([]);
      setProjects([]);
    }
  }, [isAuthenticated, setActiveProjectId]);

  useEffect(() => {
    refreshWorkspaceData();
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
      setFeatures(DEFAULT_FEATURES);
      return;
    }

    setProjectMeta({
      name: activeProject.name || '',
      identifier: activeProject.identifier || '',
      description: activeProject.description || '',
      leadId: activeProject.ownerId || '',
      network: activeProject.visibility || 'private',
    });

    const s = activeProject.settings || {};
    setFeatures({
      cycles: s.enableCycles !== false,
      modules: s.enableModules !== false,
      views: s.enableViews !== false,
      pages: s.enablePages !== false,
      analytics: s.enableAnalytics !== false,
    });

    if (activeProject.workspaceId) {
      setActiveWorkspaceId(activeProject.workspaceId);
    }
  }, [activeProject]);

  const {
    role, isOwner, isReadOnly, canWriteTasks, canCreateTasks, canCommentTasks, canDeleteTasks, canManageColumns, reloadAccess,
  } = useKanbanPermissions(
    activeProjectId, currentUser.id, activeProject?.status,
  );
  const {
    boardIssues, setBoardIssues, columns, boardStatus, boardError, isRefreshing, boardRevision,
    columnMeta, unmappedTaskCount, refreshBoard, loadMoreColumn, createColumn, renameColumn,
    reorderColumns, deleteColumnWithMove, isManagingColumns, isPlacingTask, optimisticTask, placeTask,
  } = useKanbanBoard(activeProjectId, canManageColumns, reloadAccess, currentUser.id);
  const { canPlaceTask, checkPlacementAccess } = useTaskPlacementAccess(activeProjectId, currentUser.id, role, canWriteTasks);

  const showTaskRows = pathname === '/projects/list' || pathname === '/projects/my-issues';
  const { taskRows, taskRowsLoading, taskRowsError, retryTaskRows, updateTaskRows } = useProjectTaskRows(
    activeProjectId, showTaskRows, boardRevision,
  );

  const issues = useMemo(() => {
    const labelsById = new Map(labels.map((label) => [label.id, label]));
    if (!taskRows) return boardIssues.map((issue) => withIssueLabels(issue, labelsById));
    const cards = new Map(boardIssues.map((issue) => [issue.id, issue]));
    return taskRows.map((row) => {
      const card = optimisticTask?.id === row.id ? optimisticTask : cards.get(row.id);
      return withIssueLabels(card && card.version >= row.version ? card : row, labelsById);
    });
  }, [boardIssues, labels, optimisticTask, taskRows]);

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
    const getLabels = async () => {
      const labels = [];
      let totalPages = 1;
      for (let page = 1; page <= totalPages; page++) {
        const response = await getProjectLabelsApi(activeProjectId, { ...options, params: { page, limit: 100 } });
        const data = unwrapData(response.data);
        if (Array.isArray(data)) return data;
        labels.push(...(data?.items ?? []));
        totalPages = data?.meta?.totalPages ?? 1;
      }
      return labels;
    };
    const [membersResult, labelsResult] = await Promise.allSettled([
      getProjectMembersApi(activeProjectId, options),
      getLabels(),
    ]);
    if (controller.signal.aborted || activeProjectRef.current !== activeProjectId) return;

    if (membersResult.status === 'fulfilled') {
      const data = unwrapData(membersResult.value.data);
      const raw = Array.isArray(data) ? data : data?.members ?? [];
      setProjectPeople({
        projectId: activeProjectId,
        members: raw.map((member) => ({
          id: member.userId || member.id || member._id,
          name: member.displayName || member.name || member.email || member.userId || '',
          email: member.email || '',
          role: member.role || '',
          roleName: member.roleName || member.role || '',
          avatar: member.avatar || '',
        })),
      });
    }

    if (labelsResult.status === 'fulfilled') {
      setProjectLabels({
        projectId: activeProjectId,
        labels: labelsResult.value.map((label) => ({
          id: label.id || label._id,
          name: label.name || '',
          color: label.color || '#3b82f6',
        })),
      });
    }
  }, [activeProjectId]);

  const refreshActiveProjectData = useCallback(
    () => Promise.all([refreshProjectMetadata(), refreshBoard()]),
    [refreshProjectMetadata, refreshBoard],
  );

  const reloadTaskAccess = () => { reloadAccess(); void refreshProjectMetadata(); };
  const permissionsForTask = (issue) => taskPermissions(issue, { role, currentUser, canWriteTasks, isReadOnly, isManagingColumns });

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

  const createView = (viewData) => {
    const newView = {
      id: `vw-${Date.now()}`,
      name: viewData.name || 'Chế độ xem mới',
      description: viewData.description || '',
      filters: viewData.filters || { priority: 'all', state: 'all', assignee: 'all' },
      layout: viewData.layout || 'list',
      isFavorite: false,
    };
    setViews((prev) => [newView, ...prev]);
    return newView;
  };

  const deleteView = (viewId) => {
    setViews((prev) => prev.filter((v) => v.id !== viewId));
  };

  const createLabel = async (labelData) => {
    if (activeProjectId) {
      try {
        await createProjectLabelApi(activeProjectId, {
          name: labelData.name,
          color: labelData.color || '#3b82f6',
        });
        await refreshActiveProjectData();
        return;
      } catch {
        return;
      }
    }
    const newLabel = {
      id: `lbl-${Date.now()}`,
      name: labelData.name,
      color: labelData.color || '#3b82f6',
    };
    setLabels((prev) => [...prev, newLabel]);
  };

  const deleteLabel = async (labelId) => {
    if (activeProjectId) {
      try {
        await deleteProjectLabelApi(activeProjectId, labelId);
        await refreshActiveProjectData();
        return;
      } catch {
        return;
      }
    }
    setLabels((prev) => prev.filter((l) => l.id !== labelId));
  };

  const updateProjectMeta = (updates) => {
    setProjectMeta((prev) => ({ ...prev, ...updates }));
  };

  const toggleFeature = (featureKey) => {
    setFeatures((prev) => ({ ...prev, [featureKey]: !prev[featureKey] }));
  };

  const clearAllFilters = () => {
    setActiveFilters({
      states: [],
      priorities: [],
      assignees: [],
      labels: [],
    });
    setSelectedAssignee('all');
    setSelectedPriority('all');
    setSelectedLabel('all');
    setSearchQuery('');
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (
        (e.key === 'c' || e.key === 'C') &&
        (!activeProjectId || canCreateTasks) &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault();
        setIsCreateModalOpen(true);
      } else if (
        e.key === '?' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [activeProjectId, canCreateTasks]);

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
      comments: [],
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

  const deleteIssue = async (issueId) => {
    if (activeProjectId && (!canDeleteTasks || isManagingColumns)) return;
    const current = issues.find((item) => item.id === issueId);
    if (activeProjectId && current) {
      try {
        await deleteProjectTaskApi(activeProjectId, issueId, current.version || 1);
        await refreshActiveProjectData();
      } catch {
        return;
      }
    } else {
      setIssues((prev) => prev.filter((item) => item.id !== issueId));
    }
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue(null);
    }
  };

  const toggleSubtask = (issueId, subtaskId) => {
    if (activeProjectId && !canWriteTasks) return;
    setIssues((prev) =>
      prev.map((item) => {
        if (item.id !== issueId) return item;
        const updatedSubtasks = (item.subtasks || []).map((st) =>
          st.id === subtaskId ? { ...st, completed: !st.completed } : st,
        );
        return { ...item, subtasks: updatedSubtasks };
      }),
    );
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue((prev) => ({
        ...prev,
        subtasks: (prev.subtasks || []).map((st) =>
          st.id === subtaskId ? { ...st, completed: !st.completed } : st,
        ),
      }));
    }
  };

  const addSubtask = (issueId, title) => {
    if (!title.trim() || (activeProjectId && !canWriteTasks)) return;
    const newSt = { id: `st-${Date.now()}`, title: title.trim(), completed: false };
    setIssues((prev) =>
      prev.map((item) =>
        item.id === issueId ? { ...item, subtasks: [...(item.subtasks || []), newSt] } : item,
      ),
    );
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue((prev) => ({
        ...prev,
        subtasks: [...(prev.subtasks || []), newSt],
      }));
    }
  };

  const addComment = (issueId, content) => {
    if (!content.trim() || (activeProjectId && !canCommentTasks)) return;
    const newCm = {
      id: `cm-${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.name,
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };
    setIssues((prev) =>
      prev.map((item) =>
        item.id === issueId ? { ...item, comments: [...(item.comments || []), newCm] } : item,
      ),
    );
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue((prev) => ({
        ...prev,
        comments: [...(prev.comments || []), newCm],
      }));
    }
  };

  const bulkUpdateIssues = async (issueIds, updates) => {
    for (const issueId of issueIds) {
      if (activeProjectRef.current !== activeProjectId) return;
      if (updates.columnId) await moveTask(issueId, updates.columnId);
      if (updates.assigneeId) await assignIssue(issueId, updates.assigneeId);
      if (updates.priority) await updateIssue(issueId, updates);
    }
  };

  const bulkDeleteIssues = async (issueIds) => {
    for (const id of issueIds) {
      await deleteIssue(id);
    }
  };

  const filteredIssues = issues
    .filter((issue) => {
      const matchesSearch =
        issue.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        issue.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (issue.description && issue.description.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesAssignee =
        selectedAssignee === 'all' || (issue.assigneeIds ?? [issue.assigneeId]).includes(selectedAssignee);

      const matchesPriority =
        selectedPriority === 'all' || issue.priority === selectedPriority;

      const matchesLabel =
        selectedLabel === 'all' || (issue.labels && issue.labels.includes(selectedLabel));

      const matchesMultiStates =
        !activeFilters.states.length || activeFilters.states.includes(issue.columnId);

      const matchesMultiPriorities =
        !activeFilters.priorities.length || activeFilters.priorities.includes(issue.priority);

      const matchesMultiAssignees =
        !activeFilters.assignees.length || (issue.assigneeIds ?? [issue.assigneeId]).some((id) => activeFilters.assignees.includes(id));

      const matchesMultiLabels =
        !activeFilters.labels.length ||
        (issue.labels && issue.labels.some((lbl) => activeFilters.labels.includes(lbl)));

      return (
        matchesSearch &&
        matchesAssignee &&
        matchesPriority &&
        matchesLabel &&
        matchesMultiStates &&
        matchesMultiPriorities &&
        matchesMultiAssignees &&
        matchesMultiLabels
      );
    })
    .sort((a, b) => {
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

  return (
    <ProjectContext.Provider
      value={{
        workspaces,
        projects,
        activeWorkspaceId,
        setActiveWorkspaceId,
        activeWorkspace,
        activeProjectId,
        setActiveProjectId,
        activeProject,
        refreshWorkspaceData,
        refreshActiveProjectData,
        columns,
        issues,
        filteredIssues,
        members,
        activities,
        currentUser,
        searchQuery,
        setSearchQuery,
        selectedAssignee,
        setSelectedAssignee,
        selectedPriority,
        setSelectedPriority,
        selectedLabel,
        setSelectedLabel,
        moveTask,
        createIssue,
        updateIssue,
        assignIssue,
        deleteIssue,
        boardStatus,
        boardError,
        boardRevision,
        isRefreshing,
        columnMeta,
        unmappedTaskCount,
        refreshBoard,
        loadMoreColumn,
        createColumn,
        renameColumn,
        reorderColumns,
        deleteColumnWithMove,
        isManagingColumns,
        isPlacingTask,
        isReadOnly,
        role,
        permissionsForTask,
        canPlaceTask,
        checkPlacementAccess,
        reloadTaskAccess,
        canWriteTasks,
        canCreateTasks,
        canCommentTasks,
        canDeleteTasks,
        canManageColumns,
        taskRowsLoading,
        taskRowsError,
        retryTaskRows,
        toggleSubtask,
        addSubtask,
        addComment,
        activeModalIssue,
        setActiveModalIssue,
        isCreateModalOpen,
        setIsCreateModalOpen,
        isCommandPaletteOpen,
        setIsCommandPaletteOpen,
        sidebarCollapsed,
        setSidebarCollapsed,
        createDefaultColumnId,
        setCreateDefaultColumnId,
        bulkUpdateIssues,
        bulkDeleteIssues,
        cycles,
        setCycles,
        modules,
        setModules,
        notifications,
        setNotifications,
        peekMode,
        setPeekMode,
        groupBy,
        setGroupBy,
        orderBy,
        setOrderBy,
        displayProperties,
        setDisplayProperties,
        activeFilters,
        setActiveFilters,
        clearAllFilters,
        pages,
        setPages,
        createPage,
        updatePage,
        deletePage,
        views,
        setViews,
        createView,
        deleteView,
        labels,
        setLabels,
        createLabel,
        deleteLabel,
        projectMeta,
        updateProjectMeta,
        features,
        toggleFeature,
        isShortcutsOpen,
        setIsShortcutsOpen,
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
