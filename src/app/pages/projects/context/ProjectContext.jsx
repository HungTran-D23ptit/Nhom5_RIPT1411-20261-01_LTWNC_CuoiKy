import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { useAuthContext } from 'app/contexts/auth/context';
import {
  getProjectMembersApi,
  getProjectsApi,
  getWorkspacesApi,
} from 'api/workspace.api';
import {
  createKanbanColumnApi,
  createProjectLabelApi,
  createProjectTaskApi,
  deleteKanbanColumnApi,
  deleteProjectLabelApi,
  deleteProjectTaskApi,
  getProjectKanbanApi,
  getProjectLabelsApi,
  moveKanbanTaskApi,
  updateProjectTaskApi,
} from 'api/board.api';

const ProjectContext = createContext(null);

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

const STATUS_GROUP_COLOR = {
  TODO: 'amber',
  IN_PROGRESS: 'blue',
  REVIEW: 'purple',
  DONE: 'emerald',
};

const normalizePriorityToUi = (priority) => {
  const val = String(priority || 'MEDIUM').toLowerCase();
  if (val === 'urgent' || val === 'high' || val === 'medium' || val === 'low') {
    return val;
  }
  return 'medium';
};

const normalizePriorityToApi = (priority) => {
  const val = String(priority || 'medium').toUpperCase();
  if (val === 'URGENT' || val === 'HIGH' || val === 'MEDIUM' || val === 'LOW') {
    return val;
  }
  return 'MEDIUM';
};

const normalizeDateInput = (value) => {
  if (!value) return '';
  const str = String(value);
  return str.length >= 10 ? str.slice(0, 10) : str;
};

export function ProjectProvider({ children }) {
  const { user: authUser, isAuthenticated } = useAuthContext();

  const [workspaces, setWorkspaces] = useState([]);
  const [projects, setProjects] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('');
  const [activeProjectId, setActiveProjectIdState] = useState(
    () => localStorage.getItem('activeBackendProjectId') || '',
  );

  const [boardVersion, setBoardVersion] = useState(1);
  const [columns, setColumns] = useState([]);
  const [issues, setIssues] = useState([]);
  const [members, setMembers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [modules, setModules] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [pages, setPages] = useState([]);
  const [views, setViews] = useState([]);
  const [labels, setLabels] = useState([]);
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
      const [wsRes, projRes] = await Promise.all([
        getWorkspacesApi('', { skipToast: true }),
        getProjectsApi({}, { skipToast: true }),
      ]);
      const wsList = Array.isArray(wsRes?.data?.data) ? wsRes.data.data : [];
      const projList = Array.isArray(projRes?.data?.data) ? projRes.data.data : [];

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

  const refreshActiveProjectData = useCallback(async () => {
    if (!isAuthenticated || !activeProjectId) {
      setMembers([]);
      setColumns([]);
      setIssues([]);
      setLabels([]);
      setBoardVersion(1);
      return;
    }

    const [membersResult, kanbanResult, labelsResult] = await Promise.allSettled([
      getProjectMembersApi(activeProjectId, { skipToast: true }),
      getProjectKanbanApi(activeProjectId, { skipToast: true }),
      getProjectLabelsApi(activeProjectId, { skipToast: true }),
    ]);

    if (membersResult.status === 'fulfilled') {
      const rawMembers = Array.isArray(membersResult.value?.data?.data)
        ? membersResult.value.data.data
        : [];
      setMembers(
        rawMembers.map((m) => ({
          id: m.userId || m.id || m._id,
          name: m.name || m.email || m.userId || '',
          email: m.email || '',
          role: m.roleName || m.role || '',
          avatar: m.avatar || '',
        })),
      );
    } else {
      setMembers([]);
    }

    let labelMap = {};
    if (labelsResult.status === 'fulfilled') {
      const rawPayload = labelsResult.value?.data?.data;
      const rawLabels = Array.isArray(rawPayload?.items)
        ? rawPayload.items
        : Array.isArray(rawPayload)
          ? rawPayload
          : [];
      const normalizedLabels = rawLabels.map((l) => ({
        id: l.id || l._id,
        name: l.name || '',
        color: l.color || '#3b82f6',
      }));
      setLabels(normalizedLabels);
      labelMap = normalizedLabels.reduce((acc, item) => {
        acc[item.id] = item.name;
        return acc;
      }, {});
    } else {
      setLabels([]);
    }

    if (kanbanResult.status === 'fulfilled') {
      const board = kanbanResult.value?.data?.data || {};
      const rawCols = Array.isArray(board.columns) ? board.columns : [];
      setBoardVersion(Number(board.boardVersion) || 1);

      const mappedCols = rawCols.map((col) => ({
        id: col.id,
        title: col.name || col.title || col.statusGroup || '',
        statusGroup: col.statusGroup || 'TODO',
        color: STATUS_GROUP_COLOR[col.statusGroup] || 'slate',
        wipLimit: col.wipLimit || null,
      }));
      setColumns(mappedCols);

      if (mappedCols.length > 0) {
        setCreateDefaultColumnId((prev) =>
          mappedCols.some((c) => c.id === prev) ? prev : mappedCols[0].id,
        );
      }

      const mappedIssues = [];
      rawCols.forEach((col) => {
        const cards = Array.isArray(col.cards) ? col.cards : [];
        cards.forEach((card) => {
          const cardLabelNames = Array.isArray(card.labelIds)
            ? card.labelIds.map((lid) => labelMap[lid] || lid).filter(Boolean)
            : [];
          mappedIssues.push({
            id: card.id,
            key: card.code || card.id?.slice(-6)?.toUpperCase() || '',
            title: card.title || '',
            description: card.description || '',
            columnId: card.columnId || col.id,
            status: card.status || col.statusGroup || 'TODO',
            priority: normalizePriorityToUi(card.priority),
            assigneeId: card.assigneeId || '',
            labels: cardLabelNames,
            startDate: normalizeDateInput(card.startDate),
            dueDate: normalizeDateInput(card.dueDate),
            version: Number(card.version) || 1,
            subtasks: Array.isArray(card.subtasks) ? card.subtasks : [],
            comments: Array.isArray(card.comments) ? card.comments : [],
            createdAt: card.createdAt || new Date().toISOString(),
          });
        });
      });
      setIssues(mappedIssues);
    } else {
      setColumns([]);
      setIssues([]);
      setBoardVersion(1);
    }
  }, [isAuthenticated, activeProjectId]);

  useEffect(() => {
    refreshActiveProjectData();
  }, [refreshActiveProjectData]);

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
        !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault();
        setIsCreateModalOpen(true);
      } else if (
        e.key === '?' &&
        !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const moveTask = async (issueId, targetColumnId) => {
    const targetIssue = issues.find((item) => item.id === issueId);
    if (!targetIssue || targetIssue.columnId === targetColumnId) return;

    const targetCol = columns.find((c) => c.id === targetColumnId);
    setIssues((prev) =>
      prev.map((item) =>
        item.id === issueId ? { ...item, columnId: targetColumnId } : item,
      ),
    );

    if (activeProjectId) {
      try {
        await moveKanbanTaskApi(activeProjectId, issueId, {
          version: targetIssue.version || 1,
          targetColumnId,
          beforeTaskId: null,
        });
        await refreshActiveProjectData();
      } catch {
        await refreshActiveProjectData();
        return;
      }
    }

    setActivities((actPrev) => [
      {
        id: `act-${Date.now()}`,
        actorName: currentUser.name,
        action: `đã chuyển sang ${targetCol?.title || targetColumnId}`,
        target: `${targetIssue.key}: ${targetIssue.title}`,
        time: 'Vừa xong',
      },
      ...actPrev,
    ]);
  };

  const createIssue = async (data) => {
    const todayIso = new Date().toISOString().split('T')[0];
    const defaultDue = new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];

    if (activeProjectId) {
      try {
        const res = await createProjectTaskApi(activeProjectId, {
          title: data.title,
          description: data.description || undefined,
          priority: normalizePriorityToApi(data.priority),
          startDate: data.startDate || todayIso,
          dueDate: data.dueDate || defaultDue,
          assigneeId: data.assigneeId || currentUser.id || undefined,
        });
        await refreshActiveProjectData();
        return res?.data?.data || null;
      } catch {
        return null;
      }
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
      dueDate: data.dueDate || defaultDue,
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
    setIssues((prev) =>
      prev.map((item) => (item.id === issueId ? { ...item, ...updates } : item)),
    );
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue((prev) => (prev ? { ...prev, ...updates } : null));
    }

    if (activeProjectId && current) {
      try {
        await updateProjectTaskApi(activeProjectId, issueId, {
          version: current.version || 1,
          ...(updates.title !== undefined ? { title: updates.title } : {}),
          ...(updates.description !== undefined ? { description: updates.description } : {}),
          ...(updates.priority !== undefined
            ? { priority: normalizePriorityToApi(updates.priority) }
            : {}),
        });
        await refreshActiveProjectData();
      } catch {
        await refreshActiveProjectData();
      }
    }
  };

  const deleteIssue = async (issueId) => {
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

  const addColumn = async (title, statusGroup = 'TODO') => {
    if (!title.trim()) return;
    if (activeProjectId) {
      try {
        await createKanbanColumnApi(activeProjectId, {
          name: title.trim(),
          statusGroup: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'].includes(statusGroup)
            ? statusGroup
            : 'TODO',
          boardVersion,
        });
        await refreshActiveProjectData();
        return;
      } catch {
        return;
      }
    }
    const newCol = {
      id: `col-${Date.now()}`,
      title: title.trim(),
      statusGroup: 'TODO',
      color: 'slate',
      wipLimit: null,
    };
    setColumns((prev) => [...prev, newCol]);
  };

  const deleteColumn = async (columnId) => {
    if (activeProjectId) {
      try {
        await deleteKanbanColumnApi(activeProjectId, columnId, boardVersion);
        await refreshActiveProjectData();
        return;
      } catch {
        return;
      }
    }
    setColumns((prev) => prev.filter((c) => c.id !== columnId));
    setIssues((prev) => prev.filter((i) => i.columnId !== columnId));
  };

  const toggleSubtask = (issueId, subtaskId) => {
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
    if (!title.trim()) return;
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
    if (!content.trim()) return;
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

  const bulkUpdateIssues = (issueIds, updates) => {
    setIssues((prev) =>
      prev.map((item) => (issueIds.includes(item.id) ? { ...item, ...updates } : item)),
    );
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
        selectedAssignee === 'all' || issue.assigneeId === selectedAssignee;

      const matchesPriority =
        selectedPriority === 'all' || issue.priority === selectedPriority;

      const matchesLabel =
        selectedLabel === 'all' || (issue.labels && issue.labels.includes(selectedLabel));

      const matchesMultiStates =
        !activeFilters.states.length || activeFilters.states.includes(issue.columnId);

      const matchesMultiPriorities =
        !activeFilters.priorities.length || activeFilters.priorities.includes(issue.priority);

      const matchesMultiAssignees =
        !activeFilters.assignees.length || activeFilters.assignees.includes(issue.assigneeId);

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
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }
      if (orderBy === 'created') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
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
        deleteIssue,
        addColumn,
        deleteColumn,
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
