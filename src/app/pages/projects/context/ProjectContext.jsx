import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useAuthContext } from 'app/contexts/auth/context';

const ProjectContext = createContext(null);

const INITIAL_MEMBERS = [
  {
    id: 'usr-001',
    name: 'Nguyen Van A',
    email: 'vana@ptit.edu.vn',
    role: 'Owner',
    avatar: '',
  },
  {
    id: 'usr-002',
    name: 'Tran Thi B',
    email: 'thib@ptit.edu.vn',
    role: 'Member',
    avatar: '',
  },
  {
    id: 'usr-003',
    name: 'Le Van C',
    email: 'vanc@ptit.edu.vn',
    role: 'Viewer',
    avatar: '',
  },
];

const INITIAL_COLUMNS = [
  { id: 'col-backlog', title: 'Backlog', color: 'slate', wipLimit: 10 },
  { id: 'col-todo', title: 'To Do', color: 'amber', wipLimit: 8 },
  { id: 'col-progress', title: 'In Progress', color: 'blue', wipLimit: 4 },
  { id: 'col-review', title: 'In Review', color: 'purple', wipLimit: 3 },
  { id: 'col-done', title: 'Done', color: 'emerald', wipLimit: 50 },
];

const INITIAL_ISSUES = [
  {
    id: 'iss-1',
    key: 'PLN-101',
    title: 'Thiết kế kiến trúc hệ thống Microservices',
    description: 'Xây dựng sơ đồ phân rã service, đặc tả API REST, cơ chế giao tiếp tin cậy qua Gateway.',
    columnId: 'col-done',
    priority: 'high',
    assigneeId: 'usr-001',
    labels: ['Architecture', 'NestJS'],
    dueDate: '2026-11-20',
    subtasks: [
      { id: 'st-1', title: 'Vẽ sơ đồ DDD Bounded Contexts', completed: true },
      { id: 'st-2', title: 'Định nghĩa 5 quy tắc nghiệp vụ', completed: true },
      { id: 'st-3', title: 'Tạo tài liệu OpenAPI specs', completed: true },
    ],
    comments: [
      {
        id: 'cm-1',
        authorId: 'usr-001',
        authorName: 'Nguyen Van A',
        content: 'Đã hoàn thành sơ đồ và gửi cả nhóm review.',
        createdAt: '2026-11-15T09:30:00Z',
      },
    ],
    createdAt: '2026-11-10T08:00:00Z',
  },
  {
    id: 'iss-2',
    key: 'PLN-102',
    title: 'Xây dựng API Gateway và cơ chế định tuyến',
    description: 'Cấu hình Reverse Proxy, Rate Limiting 120 req/min và chuyển tiếp Correlation ID.',
    columnId: 'col-review',
    priority: 'urgent',
    assigneeId: 'usr-002',
    labels: ['Backend', 'Gateway'],
    dueDate: '2026-11-25',
    subtasks: [
      { id: 'st-4', title: 'Setup proxy controller', completed: true },
      { id: 'st-5', title: 'Tích hợp Rate Limiting', completed: true },
      { id: 'st-6', title: 'Viết test case Postman Gateway', completed: false },
    ],
    comments: [],
    createdAt: '2026-11-12T10:15:00Z',
  },
  {
    id: 'iss-3',
    key: 'PLN-103',
    title: 'Tích hợp bảng Kanban kéo thả phong cách Plane',
    description: 'Xây dựng giao diện Kanban board với kéo thả mượt mà, đổi thứ tự thẻ và đổi cột.',
    columnId: 'col-progress',
    priority: 'high',
    assigneeId: 'usr-001',
    labels: ['Frontend', 'UI/UX'],
    dueDate: '2026-11-28',
    subtasks: [
      { id: 'st-7', title: 'Thiết kế thẻ bài Plane Issue Card', completed: true },
      { id: 'st-8', title: 'Kéo thả giữa các cột', completed: true },
      { id: 'st-9', title: 'Modal chi tiết thẻ', completed: false },
    ],
    comments: [],
    createdAt: '2026-11-14T14:00:00Z',
  },
  {
    id: 'iss-4',
    key: 'PLN-104',
    title: 'Xây dựng Dashboard phân tích khối lượng công việc',
    description: 'Biểu đồ phân bổ thẻ theo cột, thống kê thẻ quá hạn và biểu đồ workload thành viên.',
    columnId: 'col-todo',
    priority: 'medium',
    assigneeId: 'usr-002',
    labels: ['Frontend', 'Analytics'],
    dueDate: '2026-12-05',
    subtasks: [
      { id: 'st-10', title: 'Tích hợp ApexCharts Bar Chart', completed: false },
      { id: 'st-11', title: 'Tính tỷ lệ hoàn thành dự án', completed: false },
    ],
    comments: [],
    createdAt: '2026-11-15T11:20:00Z',
  },
  {
    id: 'iss-5',
    key: 'PLN-105',
    title: 'Kiểm thử các kịch bản lỗi mạng và timeout 3000ms',
    description: 'Thực hiện 2 kịch bản giả lập lỗi tắt service và chậm phản hồi để ghi số liệu.',
    columnId: 'col-todo',
    priority: 'medium',
    assigneeId: 'usr-002',
    labels: ['Testing', 'DevOps'],
    dueDate: '2026-12-10',
    subtasks: [
      { id: 'st-12', title: 'Giả lập tắt activity service', completed: false },
      { id: 'st-13', title: 'Đo lường thời gian timeout 504', completed: false },
    ],
    comments: [],
    createdAt: '2026-11-16T09:45:00Z',
  },
  {
    id: 'iss-6',
    key: 'PLN-106',
    title: 'Viết trang "Việc của tôi" tổng hợp thẻ cá nhân',
    description: 'Bộ lọc gom tất cả công việc được giao cho tài khoản hiện tại từ mọi dự án.',
    columnId: 'col-backlog',
    priority: 'low',
    assigneeId: 'usr-001',
    labels: ['Frontend', 'Feature'],
    dueDate: '2026-12-15',
    subtasks: [],
    comments: [],
    createdAt: '2026-11-16T16:00:00Z',
  },
];

const INITIAL_ACTIVITIES = [
  {
    id: 'act-1',
    actorName: 'Nguyen Van A',
    action: 'đã tạo thẻ',
    target: 'PLN-101: Thiết kế kiến trúc hệ thống Microservices',
    time: '2 ngày trước',
  },
  {
    id: 'act-2',
    actorName: 'Tran Thi B',
    action: 'đã chuyển sang In Review',
    target: 'PLN-102: Xây dựng API Gateway và cơ chế định tuyến',
    time: '1 ngày trước',
  },
  {
    id: 'act-3',
    actorName: 'Nguyen Van A',
    action: 'đã hoàn thành',
    target: 'PLN-101: Thiết kế kiến trúc hệ thống Microservices',
    time: '5 giờ trước',
  },
];

const INITIAL_CYCLES = [
  {
    id: 'cyc-1',
    title: 'Cycle 01: Core Architecture & Gateway',
    description: 'Thiết lập khung vi dịch vụ, xác thực JWT và Reverse Proxy định tuyến.',
    startDate: '2026-11-01',
    endDate: '2026-11-20',
    status: 'active',
  },
  {
    id: 'cyc-2',
    title: 'Cycle 02: Kanban & UI Polish',
    description: 'Tái tạo 100% giao diện Plane, kéo thả thẻ, lọc nâng cao.',
    startDate: '2026-11-21',
    endDate: '2026-12-05',
    status: 'upcoming',
  },
  {
    id: 'cyc-3',
    title: 'Cycle 03: Performance & Load Testing',
    description: 'Đo lường latency p99, tích hợp Prometheus và Grafana metrics.',
    startDate: '2026-12-06',
    endDate: '2026-12-20',
    status: 'planned',
  },
];

const INITIAL_MODULES = [
  {
    id: 'mod-1',
    title: 'Architecture & System Design',
    leadId: 'usr-001',
    status: 'completed',
    startDate: '2026-11-01',
    targetDate: '2026-11-15',
  },
  {
    id: 'mod-2',
    title: 'Authentication & API Gateway',
    leadId: 'usr-002',
    status: 'in_progress',
    startDate: '2026-11-10',
    targetDate: '2026-11-25',
  },
  {
    id: 'mod-3',
    title: 'Plane Frontend UI/UX Clone',
    leadId: 'usr-001',
    status: 'in_progress',
    startDate: '2026-11-12',
    targetDate: '2026-11-30',
  },
  {
    id: 'mod-4',
    title: 'Activity & Analytics Engine',
    leadId: 'usr-003',
    status: 'planned',
    startDate: '2026-11-20',
    targetDate: '2026-12-10',
  },
];

const INITIAL_NOTIFICATIONS = [
  {
    id: 'notif-1',
    title: 'Tran Thi B đã giao việc cho bạn',
    detail: 'PLN-103: Tích hợp bảng Kanban kéo thả phong cách Plane',
    time: '10 phút trước',
    read: false,
  },
  {
    id: 'notif-2',
    title: 'Nguyen Van A đã bình luận vào thẻ của bạn',
    detail: 'Đã hoàn thành sơ đồ và gửi cả nhóm review.',
    time: '1 giờ trước',
    read: false,
  },
];

const INITIAL_PAGES = [
  {
    id: 'pg-1',
    title: 'Kiến trúc & Đặc tả kỹ thuật hệ thống Groupwork',
    content: `# Kiến trúc tổng thể\n\nHệ thống bao gồm các phân hệ chính:\n- **API Gateway**: Quản lý định tuyến và xác thực JWT.\n- **Project Service**: Quản lý Workspace, Dự án, Nhãn và Thành viên.\n- **Issue Tracking Service**: Quản lý thẻ công việc, trạng thái, chu kỳ và phân hệ.\n\n## Yêu cầu phi chức năng\n- Thời gian phản hồi API p99 < 150ms\n- Đảm bảo tính nhất quán dữ liệu qua Event-driven architecture.`,
    icon: '📄',
    isFavorite: true,
    isLocked: false,
    access: 'public',
    authorId: 'usr-001',
    authorName: 'Nguyen Van A',
    updatedAt: '2026-11-17T14:20:00Z',
  },
  {
    id: 'pg-2',
    title: 'Quy chuẩn đóng góp mã nguồn (Coding Guidelines)',
    content: `# Quy định về Code Style\n\n1. Sử dụng Tailwind CSS cho toàn bộ styling.\n2. Tuân thủ cấu trúc thư mục dạng module theo từng tính năng.\n3. Viết unit test cho các luồng xử lý state phức tạp.`,
    icon: '📘',
    isFavorite: true,
    isLocked: true,
    access: 'public',
    authorId: 'usr-002',
    authorName: 'Tran Thi B',
    updatedAt: '2026-11-16T10:00:00Z',
  },
  {
    id: 'pg-3',
    title: 'Ghi chú cuộc họp phân bổ Sprint 1',
    content: `# Biên bản họp\n\n- Thống nhất deadline Sprint 1 vào ngày 30/11/2026.\n- Hoàn thiện bảng Kanban kéo thả và ngăn kéo Side-Peek.\n- Chuẩn bị báo cáo tiến độ tuần tới.`,
    icon: '📝',
    isFavorite: false,
    isLocked: false,
    access: 'private',
    authorId: 'usr-001',
    authorName: 'Nguyen Van A',
    updatedAt: '2026-11-15T09:00:00Z',
  },
];

const INITIAL_VIEWS = [
  {
    id: 'vw-1',
    name: 'Công việc khẩn cấp (Urgent Issues)',
    description: 'Tất cả các thẻ có độ ưu tiên khẩn cấp cần xử lý ngay',
    filters: { priority: 'urgent', state: 'all', assignee: 'all' },
    layout: 'kanban',
    isFavorite: true,
  },
  {
    id: 'vw-2',
    name: 'Thẻ đang thực hiện (In Progress)',
    description: 'Danh sách công việc đang được triển khai trong tuần',
    filters: { priority: 'all', state: 'col-progress', assignee: 'all' },
    layout: 'list',
    isFavorite: true,
  },
  {
    id: 'vw-3',
    name: 'Nhiệm vụ của Nguyen Van A',
    description: 'Các công việc được giao cho trưởng nhóm',
    filters: { priority: 'all', state: 'all', assignee: 'usr-001' },
    layout: 'list',
    isFavorite: false,
  },
];

const INITIAL_LABELS = [
  { id: 'lbl-1', name: 'Architecture', color: '#6366f1' },
  { id: 'lbl-2', name: 'NestJS', color: '#ec4899' },
  { id: 'lbl-3', name: 'Backend', color: '#f59e0b' },
  { id: 'lbl-4', name: 'Gateway', color: '#10b981' },
  { id: 'lbl-5', name: 'Frontend', color: '#3b82f6' },
  { id: 'lbl-6', name: 'UI/UX', color: '#8b5cf6' },
  { id: 'lbl-7', name: 'DevOps', color: '#06b6d4' },
  { id: 'lbl-8', name: 'Database', color: '#f97316' },
];

const INITIAL_PROJECT_META = {
  name: 'PTIT Groupwork',
  identifier: 'PLN',
  description: 'Nền tảng quản lý dự án nhóm học tập công nghệ thông tin PTIT theo chuẩn kiến trúc Plane.',
  leadId: 'usr-001',
  network: 'public',
};

const INITIAL_FEATURES = {
  cycles: true,
  modules: true,
  views: true,
  pages: true,
  analytics: true,
};

export function ProjectProvider({ children }) {
  const [columns, setColumns] = useState(() => {
    const saved = localStorage.getItem('plane_columns');
    return saved ? JSON.parse(saved) : INITIAL_COLUMNS;
  });

  const [issues, setIssues] = useState(() => {
    const saved = localStorage.getItem('plane_issues');
    return saved ? JSON.parse(saved) : INITIAL_ISSUES;
  });

  const [members] = useState(INITIAL_MEMBERS);
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);
  const { user: authUser } = useAuthContext();
  const currentUser = useMemo(() => {
    if (authUser) {
      const resolvedName =
        authUser.name ||
        [authUser.firstName, authUser.lastName].filter(Boolean).join(' ').trim() ||
        (authUser.email ? authUser.email.split('@')[0] : 'User');

      return {
        id: authUser.id || authUser._id || 'user-me',
        name: resolvedName,
        email: authUser.email || '',
        avatar: authUser.avatar || '',
        role: authUser.role || 'Member',
      };
    }
    return INITIAL_MEMBERS[0];
  }, [authUser]);
  const [cycles, setCycles] = useState(INITIAL_CYCLES);
  const [modules, setModules] = useState(INITIAL_MODULES);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState('all');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [selectedLabel, setSelectedLabel] = useState('all');

  const [activeModalIssue, setActiveModalIssue] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [createDefaultColumnId, setCreateDefaultColumnId] = useState('col-todo');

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

  const [pages, setPages] = useState(() => {
    const saved = localStorage.getItem('plane_pages');
    return saved ? JSON.parse(saved) : INITIAL_PAGES;
  });

  const [views, setViews] = useState(() => {
    const saved = localStorage.getItem('plane_views');
    return saved ? JSON.parse(saved) : INITIAL_VIEWS;
  });

  const [labels, setLabels] = useState(() => {
    const saved = localStorage.getItem('plane_labels');
    return saved ? JSON.parse(saved) : INITIAL_LABELS;
  });

  const [projectMeta, setProjectMeta] = useState(() => {
    const saved = localStorage.getItem('plane_project_meta');
    return saved ? JSON.parse(saved) : INITIAL_PROJECT_META;
  });

  const [features, setFeatures] = useState(() => {
    const saved = localStorage.getItem('plane_features');
    return saved ? JSON.parse(saved) : INITIAL_FEATURES;
  });

  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('plane_pages', JSON.stringify(pages));
  }, [pages]);

  useEffect(() => {
    localStorage.setItem('plane_views', JSON.stringify(views));
  }, [views]);

  useEffect(() => {
    localStorage.setItem('plane_labels', JSON.stringify(labels));
  }, [labels]);

  useEffect(() => {
    localStorage.setItem('plane_project_meta', JSON.stringify(projectMeta));
  }, [projectMeta]);

  useEffect(() => {
    localStorage.setItem('plane_features', JSON.stringify(features));
  }, [features]);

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
        p.id === pageId ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
      )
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

  const createLabel = (labelData) => {
    const newLabel = {
      id: `lbl-${Date.now()}`,
      name: labelData.name,
      color: labelData.color || '#3b82f6',
    };
    setLabels((prev) => [...prev, newLabel]);
    return newLabel;
  };

  const deleteLabel = (labelId) => {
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

  useEffect(() => {
    localStorage.setItem('plane_columns', JSON.stringify(columns));
  }, [columns]);

  useEffect(() => {
    localStorage.setItem('plane_issues', JSON.stringify(issues));
  }, [issues]);

  const moveTask = (issueId, targetColumnId) => {
    setIssues((prev) =>
      prev.map((item) => {
        if (item.id === issueId) {
          const targetCol = columns.find((c) => c.id === targetColumnId);
          setActivities((actPrev) => [
            {
              id: `act-${Date.now()}`,
              actorName: currentUser.name,
              action: `đã chuyển sang ${targetCol?.title || targetColumnId}`,
              target: `${item.key}: ${item.title}`,
              time: 'Vừa xong',
            },
            ...actPrev,
          ]);
          return { ...item, columnId: targetColumnId };
        }
        return item;
      })
    );
  };

  const createIssue = (data) => {
    const nextNum = issues.length + 101;
    const newIssue = {
      id: `iss-${Date.now()}`,
      key: `PLN-${nextNum}`,
      title: data.title,
      description: data.description || '',
      columnId: data.columnId || 'col-todo',
      priority: data.priority || 'medium',
      assigneeId: data.assigneeId || currentUser.id,
      labels: data.labels || ['General'],
      dueDate: data.dueDate || new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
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

  const updateIssue = (issueId, updates) => {
    setIssues((prev) =>
      prev.map((item) => (item.id === issueId ? { ...item, ...updates } : item))
    );
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue((prev) => (prev ? { ...prev, ...updates } : null));
    }
  };

  const deleteIssue = (issueId) => {
    setIssues((prev) => prev.filter((item) => item.id !== issueId));
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue(null);
    }
  };

  const addColumn = (title) => {
    if (!title.trim()) return;
    const newCol = {
      id: `col-${Date.now()}`,
      title: title.trim(),
      color: 'slate',
      wipLimit: 10,
    };
    setColumns((prev) => [...prev, newCol]);
  };

  const deleteColumn = (columnId) => {
    setColumns((prev) => prev.filter((c) => c.id !== columnId));
    setIssues((prev) => prev.filter((i) => i.columnId !== columnId));
  };

  const toggleSubtask = (issueId, subtaskId) => {
    setIssues((prev) =>
      prev.map((item) => {
        if (item.id !== issueId) return item;
        const updatedSubtasks = item.subtasks.map((st) =>
          st.id === subtaskId ? { ...st, completed: !st.completed } : st
        );
        return { ...item, subtasks: updatedSubtasks };
      })
    );
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue((prev) => ({
        ...prev,
        subtasks: prev.subtasks.map((st) =>
          st.id === subtaskId ? { ...st, completed: !st.completed } : st
        ),
      }));
    }
  };

  const addSubtask = (issueId, title) => {
    if (!title.trim()) return;
    const newSt = { id: `st-${Date.now()}`, title: title.trim(), completed: false };
    setIssues((prev) =>
      prev.map((item) =>
        item.id === issueId ? { ...item, subtasks: [...item.subtasks, newSt] } : item
      )
    );
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue((prev) => ({
        ...prev,
        subtasks: [...prev.subtasks, newSt],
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
        item.id === issueId ? { ...item, comments: [...item.comments, newCm] } : item
      )
    );
    if (activeModalIssue?.id === issueId) {
      setActiveModalIssue((prev) => ({
        ...prev,
        comments: [...prev.comments, newCm],
      }));
    }
  };

  const bulkUpdateIssues = (issueIds, updates) => {
    setIssues((prev) =>
      prev.map((item) => (issueIds.includes(item.id) ? { ...item, ...updates } : item))
    );
  };

  const bulkDeleteIssues = (issueIds) => {
    setIssues((prev) => prev.filter((item) => !issueIds.includes(item.id)));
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

