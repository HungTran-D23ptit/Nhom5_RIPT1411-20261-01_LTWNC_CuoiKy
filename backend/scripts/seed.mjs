const API_URL = (process.env.API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Ptit@2026';
const API_HOST = new URL(API_URL).hostname;
const ALLOW_REMOTE = process.env.ALLOW_REMOTE_SEED === 'true' || process.argv.includes('--allow-remote');
if (!ALLOW_REMOTE && !['localhost', '127.0.0.1', '[::1]'].includes(API_HOST)) {
  throw new Error('Seed demo mặc định chỉ cho phép API local. Thêm --allow-remote hoặc ALLOW_REMOTE_SEED=true để seed lên server remote.');
}

const DEMO_USERS = [
  {
    key: 'owner',
    role: 'OWNER',
    email: 'owner.demo@ptit.edu.vn',
    password: DEMO_PASSWORD,
    firstName: 'Nguyễn Minh',
    lastName: 'Quân',
    displayName: 'Nguyễn Minh Quân (Owner)',
  },
  {
    key: 'member',
    role: 'MEMBER',
    email: 'member.demo@ptit.edu.vn',
    password: DEMO_PASSWORD,
    firstName: 'Trần Thu',
    lastName: 'Hà',
    displayName: 'Trần Thu Hà (Member)',
  },
  {
    key: 'viewer',
    role: 'VIEWER',
    email: 'viewer.demo@ptit.edu.vn',
    password: DEMO_PASSWORD,
    firstName: 'Lê Hoàng',
    lastName: 'Nam',
    displayName: 'Lê Hoàng Nam (Viewer)',
  },
  {
    key: 'invitee',
    role: 'INVITEE',
    email: 'invitee.demo@ptit.edu.vn',
    password: DEMO_PASSWORD,
    firstName: 'Phạm Gia',
    lastName: 'Bảo',
    displayName: 'Phạm Gia Bảo (Pending invitation)',
  },
];

const DEMO_WORKSPACE_NAME = 'PTIT Nhóm 5 - LTWNC';
const DEMO_PROJECT_NAME = 'Hệ thống Quản lý Làm việc Nhóm';
const DEMO_PROJECT_IDENTIFIER = 'PTIT5';
const BENCHMARK_PROJECT_NAME = 'Benchmark Hiệu năng 500 Thẻ';
const BENCHMARK_PROJECT_IDENTIFIER = 'BENCH';

const DEFAULT_LABELS = [
  { name: 'Feature', color: '#3b82f6' },
  { name: 'Bug', color: '#ef4444' },
  { name: 'Improvement', color: '#10b981' },
  { name: 'Documentation', color: '#64748b' },
  { name: 'Design', color: '#ec4899' },
  { name: 'Research', color: '#8b5cf6' },
];

const DEFAULT_REQUIREMENTS = [
  {
    title: 'Quản lý bảng Kanban chuẩn hóa bằng Redux Toolkit và kéo thả mượt mà',
    description: 'Sử dụng createEntityAdapter, createSelector, optimistic update kèm rollback khi API lỗi.',
    priority: 'URGENT',
  },
  {
    title: 'Phân quyền theo vai trò dự án (Owner / Member / Viewer) bằng NestJS Guard',
    description: 'Kiểm tra projectId trên từng request; vai trò Viewer gọi API chỉnh sửa phải nhận mã 403.',
    priority: 'HIGH',
  },
  {
    title: 'Ghi nhật ký hoạt động tập trung bằng Interceptor và đồng bộ thời gian thực',
    description: 'Ghi audit log qua ActivityLogInterceptor, đồng bộ Socket.IO và nhắc việc sắp đến hạn.',
    priority: 'HIGH',
  },
];

function parseArgs(argv) {
  let benchmarkCards = 0;
  for (const arg of argv) {
    if (arg === '--benchmark') {
      benchmarkCards = 500;
    } else if (arg.startsWith('--cards=')) {
      const value = Number(arg.slice('--cards='.length));
      if (Number.isFinite(value) && value > 0) benchmarkCards = Math.floor(value);
    }
  }
  return { benchmarkCards };
}

function formatDay(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86_400_000 + 7 * 3_600_000);
  return date.toISOString().slice(0, 10);
}

function unwrap(payload) {
  if (payload && typeof payload === 'object' && 'data' in payload && payload.data !== undefined) {
    return payload.data;
  }
  return payload;
}

async function apiRequest(method, path, { token, body, allowStatuses = [] } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }

  if (!response.ok && !allowStatuses.includes(response.status)) {
    const message = json?.message || json?.error || response.statusText || 'Request failed';
    throw new Error(`${method} ${path} -> ${response.status}: ${message}`);
  }

  return { status: response.status, ok: response.ok, body: json, data: unwrap(json) };
}

function responseItems(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

async function apiUpload(path, { token, fields, fileName, fileContent, mimeType }) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    form.append(key, value);
  }
  form.append('file', new Blob([fileContent], { type: mimeType }), fileName);

  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!response.ok) {
    const message = json?.message || json?.error || response.statusText || 'Upload failed';
    throw new Error(`POST ${path} -> ${response.status}: ${message}`);
  }
  return unwrap(json);
}

async function waitForGateway() {
  for (let attempt = 1; attempt <= 15; attempt++) {
    try {
      const res = await fetch(`${API_URL}/health`);
      if (res.ok) return;
    } catch {
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Không thể kết nối tới API Gateway tại ${API_URL}. Hãy đảm bảo Docker backend đang chạy.`);
}

async function ensureUser(spec) {
  const loginRes = await apiRequest('POST', '/api/auth/login', {
    body: { email: spec.email, password: spec.password },
    allowStatuses: [400, 401],
  });
  if (loginRes.ok && loginRes.data?.accessToken) {
    return {
      ...spec,
      id: loginRes.data.user?.id || loginRes.data.user?._id,
      token: loginRes.data.accessToken,
    };
  }

  const signupRes = await apiRequest('POST', '/api/auth/signup', {
    body: {
      email: spec.email,
      password: spec.password,
      firstName: spec.firstName,
      lastName: spec.lastName,
    },
  });
  return {
    ...spec,
    id: signupRes.data.user?.id || signupRes.data.user?._id,
    token: signupRes.data.accessToken,
  };
}

async function ensureWorkspace(ownerToken) {
  const listRes = await apiRequest('GET', '/api/workspaces', { token: ownerToken });
  const items = Array.isArray(listRes.data) ? listRes.data : (listRes.data?.items || []);
  const existing = items.find((w) => w.name === DEMO_WORKSPACE_NAME);
  if (existing) return existing;

  const created = await apiRequest('POST', '/api/workspaces', {
    token: ownerToken,
    body: {
      name: DEMO_WORKSPACE_NAME,
      description: 'Không gian làm việc nhóm mẫu môn Lập trình Web nâng cao - PTIT Nhóm 5.',
    },
  });
  return created.data;
}

async function ensureProject(ownerToken, workspaceId, name, identifier, description) {
  const listRes = await apiRequest('GET', `/api/projects?workspaceId=${encodeURIComponent(workspaceId)}`, {
    token: ownerToken,
  });
  const items = Array.isArray(listRes.data) ? listRes.data : (listRes.data?.items || []);
  const existing = items.find((p) => p.identifier === identifier || p.name === name);
  if (existing) return existing;

  const created = await apiRequest('POST', '/api/projects', {
    token: ownerToken,
    body: { workspaceId, name, identifier, description },
  });
  return created.data;
}

async function ensureProjectMember(ownerToken, projectId, targetUser) {
  const membersRes = await apiRequest('GET', `/api/projects/${encodeURIComponent(projectId)}/members`, {
    token: ownerToken,
  });
  const members = Array.isArray(membersRes.data) ? membersRes.data : (membersRes.data?.items || []);
  const alreadyMember = members.some(
    (m) => m.userId === targetUser.id || (m.email && m.email.toLowerCase() === targetUser.email.toLowerCase()),
  );
  if (alreadyMember) return;

  let inviteToken = null;
  const inviteRes = await apiRequest('POST', `/api/projects/${encodeURIComponent(projectId)}/invitations`, {
    token: ownerToken,
    body: { email: targetUser.email, role: targetUser.role },
    allowStatuses: [409],
  });
  if (inviteRes.ok && inviteRes.data?.token) {
    inviteToken = inviteRes.data.token;
  } else {
    const pendingRes = await apiRequest('GET', '/api/projects/invitations/me', { token: targetUser.token });
    const pendingList = Array.isArray(pendingRes.data) ? pendingRes.data : (pendingRes.data?.items || []);
    const matched = pendingList.find((inv) => String(inv.projectId) === String(projectId));
    inviteToken = matched?.token || null;
  }

  if (inviteToken) {
    await apiRequest('POST', '/api/projects/invitations/accept', {
      token: targetUser.token,
      body: { token: inviteToken },
    });
  }
}

async function ensurePendingInvitation(ownerToken, projectId, invitee) {
  const path = `/api/projects/${encodeURIComponent(projectId)}/invitations`;
  const existingRes = await apiRequest('GET', path, { token: ownerToken });
  const invitations = responseItems(existingRes.data);
  const pending = invitations.find(
    (invitation) =>
      invitation.email?.toLowerCase() === invitee.email.toLowerCase() &&
      invitation.status === 'PENDING',
  );
  if (pending) return pending;

  const created = await apiRequest('POST', path, {
    token: ownerToken,
    body: { email: invitee.email, role: 'MEMBER' },
  });
  return created.data;
}

async function ensureLabels(ownerToken, projectId) {
  const existingRes = await apiRequest('GET', `/api/work/projects/${encodeURIComponent(projectId)}/labels`, {
    token: ownerToken,
  });
  const existing = Array.isArray(existingRes.data) ? existingRes.data : (existingRes.data?.items || []);
  const byName = new Map(existing.map((l) => [l.name.toLowerCase(), l]));

  for (const label of DEFAULT_LABELS) {
    if (byName.has(label.name.toLowerCase())) continue;
    const created = await apiRequest('POST', `/api/work/projects/${encodeURIComponent(projectId)}/labels`, {
      token: ownerToken,
      body: label,
      allowStatuses: [409],
    });
    if (created.ok && created.data) {
      byName.set(label.name.toLowerCase(), created.data);
    }
  }
  return byName;
}

async function ensureRequirements(ownerToken, projectId) {
  const existingRes = await apiRequest('GET', `/api/work/projects/${encodeURIComponent(projectId)}/requirements`, {
    token: ownerToken,
  });
  const existing = Array.isArray(existingRes.data) ? existingRes.data : (existingRes.data?.items || []);
  const byTitle = new Map(existing.map((requirement) => [requirement.title, requirement]));
  const created = [...existing];
  for (const req of DEFAULT_REQUIREMENTS) {
    if (byTitle.has(req.title)) continue;
    const res = await apiRequest('POST', `/api/work/projects/${encodeURIComponent(projectId)}/requirements`, {
      token: ownerToken,
      body: req,
    });
    created.push(res.data);
    byTitle.set(req.title, res.data);
  }
  return created;
}

async function seedDemoTasks(users, projectId, labelMap) {
  const owner = users.owner;
  const member = users.member;
  const boardRes = await apiRequest('GET', `/api/work/projects/${encodeURIComponent(projectId)}/kanban`, {
    token: owner.token,
  });
  const columns = boardRes.data?.columns || [];
  const inProgressCol = columns.find((c) => c.statusGroup === 'IN_PROGRESS');
  const labelId = (name) => labelMap.get(name.toLowerCase())?.id || null;

  const specs = [
    {
      title: 'Thiết kế kiến trúc Microservices và API Gateway',
      description: 'Hoàn thiện sơ đồ giao tiếp giữa Auth, Workspace, Board, Activity và Analytics service.',
      priority: 'HIGH',
      startDate: formatDay(-10),
      dueDate: formatDay(-2),
      assignee: member,
      stage: 'DONE',
      labels: ['Design', 'Documentation'],
      checklist: ['Vẽ sơ đồ kiến trúc tổng thể', 'Cấu hình route proxy trên API Gateway'],
    },
    {
      title: 'Xây dựng phân quyền RBAC theo vai trò dự án bằng NestJS Guard',
      description: 'Triển khai ProjectMembershipGuard kiểm tra projectId và chặn Viewer sửa đổi (HTTP 403).',
      priority: 'URGENT',
      startDate: formatDay(-8),
      dueDate: formatDay(-1),
      assignee: member,
      stage: 'DONE',
      labels: ['Feature'],
      checklist: ['Tạo decorator @ProjectRoles', 'Viết test kiểm tra 403 cho Viewer'],
    },
    {
      title: 'Tích hợp Redux Toolkit chuẩn hóa state Kanban (createEntityAdapter)',
      description: 'Chuẩn hóa columns và tasks bằng createEntityAdapter, viết memoized selector với createSelector.',
      priority: 'URGENT',
      startDate: formatDay(-5),
      dueDate: formatDay(1),
      assignee: member,
      stage: 'REVIEW',
      labels: ['Feature', 'Improvement'],
      checklist: ['Khởi tạo kanbanSlice', 'Đồng bộ optimistic update và rollback'],
    },
    {
      title: 'Triển khai đồng bộ bảng Kanban thời gian thực qua Socket.IO Gateway',
      description: 'Broadcast sự kiện board:changed từ NestJS WebSocket Gateway về các client đang mở dự án.',
      priority: 'HIGH',
      startDate: formatDay(-3),
      dueDate: formatDay(1),
      assignee: member,
      stage: 'REVIEW',
      labels: ['Feature'],
      checklist: ['Tạo BoardRealtimeGateway', 'Kết nối socket.io-client ở frontend'],
    },
    {
      title: 'Tối ưu hiệu năng 500 thẻ và ảo hóa danh sách List View',
      description: 'Áp dụng React.memo cho thẻ Kanban tránh re-render thẻ anh em và virtualization cho ListPage.',
      priority: 'HIGH',
      startDate: formatDay(-2),
      dueDate: formatDay(2),
      assignee: member,
      stage: 'IN_PROGRESS',
      labels: ['Improvement'],
      checklist: ['Tách PlaneIssueCardView với React.memo', 'Chụp ảnh React Profiler kiểm chứng'],
    },
    {
      title: 'Bổ sung tính năng Hoàn tác / Làm lại (Undo / Redo) kéo thả thẻ',
      description: 'Hỗ trợ nút toolbar và phím tắt Ctrl+Z / Ctrl+Y đồng bộ API backend.',
      priority: 'MEDIUM',
      startDate: formatDay(-1),
      dueDate: formatDay(3),
      assignee: owner,
      stage: 'IN_PROGRESS',
      labels: ['Feature'],
      checklist: ['Lưu lịch sử di chuyển trong Redux', 'Gắn phím tắt Ctrl+Z / Ctrl+Y'],
    },
    {
      title: 'Khắc phục lỗi hiển thị thông báo tiếng Việt trên trang Báo cáo',
      description: 'Chuẩn hóa exception filter analytics-service và hiển thị toàn bộ thông báo bằng Toast hệ thống.',
      priority: 'HIGH',
      startDate: formatDay(-6),
      dueDate: formatDay(-2),
      assignee: member,
      stage: 'IN_PROGRESS',
      labels: ['Bug'],
    },
    {
      title: 'Cài đặt lịch tự động thông báo công việc sắp đến hạn',
      description: 'Quét định kỳ các task còn hạn dưới 48 giờ và đẩy thông báo TASK_DUE_SOON về activity-service.',
      priority: 'MEDIUM',
      startDate: formatDay(0),
      dueDate: formatDay(1),
      assignee: owner,
      stage: 'TODO',
      labels: ['Feature'],
    },
    {
      title: 'Viết bộ Unit Test và RTL + userEvent cho Kanban và Rollback',
      description: 'Kiểm thử reducer kéo thả, component PlaneIssueCard và luồng rollback khi API báo lỗi.',
      priority: 'HIGH',
      startDate: formatDay(0),
      dueDate: formatDay(4),
      assignee: member,
      stage: 'TODO',
      labels: ['Documentation'],
    },
    {
      title: 'Chuẩn bị tài liệu README, slide bảo vệ và quay video demo',
      description: 'Tổng hợp hướng dẫn cài đặt Docker, tài khoản demo và kịch bản bảo vệ cuối kỳ Nhóm 5.',
      priority: 'LOW',
      startDate: formatDay(1),
      dueDate: formatDay(6),
      assignee: owner,
      stage: 'TODO',
      labels: ['Documentation', 'Research'],
    },
  ];

  const existingRes = await apiRequest(
    'GET',
    `/api/work/projects/${encodeURIComponent(projectId)}/tasks?page=1&limit=100`,
    { token: owner.token },
  );
  const existingTitles = new Set(responseItems(existingRes.data).map((task) => task.title));
  let createdCount = 0;

  for (const spec of specs) {
    if (existingTitles.has(spec.title)) continue;
    const createRes = await apiRequest('POST', `/api/work/projects/${encodeURIComponent(projectId)}/tasks`, {
      token: owner.token,
      body: {
        title: spec.title,
        description: spec.description,
        priority: spec.priority,
        startDate: spec.startDate,
        dueDate: spec.dueDate,
        assigneeId: spec.assignee.id,
      },
    });
    let task = createRes.data;
    createdCount += 1;
    existingTitles.add(spec.title);

    const resolvedLabels = (spec.labels || []).map(labelId).filter(Boolean);
    if (resolvedLabels.length > 0) {
      const labelRes = await apiRequest(
        'PUT',
        `/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/labels`,
        {
          token: owner.token,
          body: { labelIds: resolvedLabels, version: task.version },
        },
      );
      if (labelRes.data?.version) task = { ...task, ...labelRes.data };
    }

    for (const itemTitle of spec.checklist || []) {
      const clRes = await apiRequest(
        'POST',
        `/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/checklist`,
        {
          token: owner.token,
          body: { title: itemTitle, version: task.version },
        },
      );
      if (clRes.data?.version) task = { ...task, version: clRes.data.version };
    }

    if (spec.stage === 'IN_PROGRESS' && inProgressCol) {
      await apiRequest(
        'PATCH',
        `/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/placement`,
        {
          token: owner.token,
          body: { version: task.version, targetColumnId: inProgressCol.id, beforeTaskId: null },
        },
      );
    } else if (spec.stage === 'REVIEW' || spec.stage === 'DONE') {
      const submitRes = await apiRequest(
        'POST',
        `/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/results`,
        {
          token: spec.assignee.token,
          body: {
            summary: `Đã hoàn thiện và kiểm thử nội dung "${spec.title}".`,
            links: ['https://github.com/HungTran-D23ptit/Nhom5_RIPT1411-20261-01_LTWNC_CuoiKy'],
          },
        },
      );
      const resultId = submitRes.data?.id;
      if (spec.stage === 'DONE' && resultId && spec.assignee.id !== owner.id) {
        await apiRequest(
          'POST',
          `/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/results/${encodeURIComponent(resultId)}/reviews`,
          {
            token: owner.token,
            body: { decision: 'APPROVED' },
          },
        );
      }
    }
  }

  console.log(`- Đã tạo thêm ${createdCount} công việc mẫu; đã bảo đảm đủ 4 trạng thái Kanban.`);
}

async function ensurePreferences(users) {
  for (const user of Object.values(users)) {
    await apiRequest('PUT', '/api/workspaces/preferences/me', {
      token: user.token,
      body: {
        theme: 'light',
        language: 'vi',
        defaultView: user.role === 'OWNER' ? 'kanban' : 'list',
        emailNotifications: true,
        inAppNotifications: true,
      },
    });
  }
}

async function ensureDemoDocument(ownerToken, projectId) {
  const path = `/api/work/projects/${encodeURIComponent(projectId)}/documents`;
  const existingRes = await apiRequest('GET', path, { token: ownerToken });
  const found = responseItems(existingRes.data).find(
    (document) => document.title === 'Tài liệu giới thiệu dự án PTIT5',
  );
  if (found) return found;

  return apiUpload(path, {
    token: ownerToken,
    fields: {
      title: 'Tài liệu giới thiệu dự án PTIT5',
      description: 'Tài liệu mẫu để kiểm tra thư viện tài liệu và luồng minh chứng.',
      tags: 'demo,project,documentation',
    },
    fileName: 'ptit5-project-brief.txt',
    mimeType: 'text/plain',
    fileContent: [
      'PTIT5 - Hệ thống Quản lý Làm việc Nhóm',
      '',
      'Tài liệu mẫu cho môi trường local/dev.',
      'Dùng để kiểm tra thư viện tài liệu và liên kết minh chứng.',
      '',
    ].join('\n'),
  });
}

async function ensureDemoEvidence(users, projectId, task, requirement) {
  const basePath = `/api/work/projects/${encodeURIComponent(projectId)}`;
  const evidenceTitle = 'Minh chứng demo - tài liệu đặc tả';
  const evidenceRes = await apiRequest('GET', `${basePath}/evidence?limit=100`, {
    token: users.owner.token,
  });
  let evidence = responseItems(evidenceRes.data).find((item) => item.title === evidenceTitle);
  if (!evidence) {
    const requirementId = requirement.id || requirement._id;
    const created = await apiRequest('POST', `${basePath}/evidence/link`, {
      token: users.member.token,
      body: {
        title: evidenceTitle,
        description: 'Liên kết minh chứng mẫu gắn với công việc và yêu cầu dự án.',
        url: 'https://example.com/ptit5/demo-specification',
        taskId: task.id,
        requirementIds: [requirementId],
      },
    });
    evidence = created.data;
  }

  const evidenceId = evidence.id || evidence._id;
  if (evidence.status === 'SUBMITTED') {
    const reviewed = await apiRequest(
      'POST',
      `${basePath}/evidence/${encodeURIComponent(evidenceId)}/reviews`,
      {
        token: users.owner.token,
        body: { decision: 'APPROVED', comment: 'Minh chứng demo đã được xác nhận.' },
      },
    );
    evidence = reviewed.data;
  }

  const requirementId = requirement.id || requirement._id;
  const linkPath = `${basePath}/requirements/${encodeURIComponent(requirementId)}/evidence-links`;
  const linksRes = await apiRequest('GET', linkPath, { token: users.owner.token });
  const links = responseItems(linksRes.data);
  if (!links.some((link) => link.taskId === task.id && link.evidenceId === evidenceId)) {
    await apiRequest('POST', linkPath, {
      token: users.owner.token,
      body: { taskId: task.id, evidenceId },
    });
  }
}

async function ensureDemoComments(users, projectId, task) {
  const path = `/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(task.id)}/comments`;
  const existingRes = await apiRequest('GET', path, { token: users.owner.token });
  const comments = responseItems(existingRes.data);
  const content = 'Cập nhật tiến độ demo: đã phân công, gắn nhãn và bổ sung checklist.';
  if (comments.some((comment) => comment.content === content)) return;
  await apiRequest('POST', path, { token: users.member.token, body: { content } });
}

async function ensureDemoBlockers(users, projectId, task) {
  const basePath = `/api/work/projects/${encodeURIComponent(projectId)}`;
  const blockersRes = await apiRequest('GET', `${basePath}/blockers?limit=100`, {
    token: users.owner.token,
  });
  const blockers = responseItems(blockersRes.data);
  const openTitle = 'Chờ xác nhận cấu hình môi trường demo';
  if (!blockers.some((blocker) => blocker.title === openTitle && blocker.status === 'OPEN')) {
    await apiRequest('POST', `${basePath}/tasks/${encodeURIComponent(task.id)}/blockers`, {
      token: users.member.token,
      body: {
        title: openTitle,
        description: 'Trở ngại mẫu để hiển thị danh sách blocker đang mở trong dự án.',
      },
    });
  }

  const resolvedTitle = 'Đã đồng bộ tài liệu đặc tả API';
  let resolved = blockers.find((blocker) => blocker.title === resolvedTitle);
  if (!resolved) {
    const created = await apiRequest('POST', `${basePath}/tasks/${encodeURIComponent(task.id)}/blockers`, {
      token: users.member.token,
      body: {
        title: resolvedTitle,
        description: 'Trở ngại mẫu đã được xử lý để hiển thị lịch sử giải quyết.',
      },
    });
    resolved = created.data;
  }
  if (resolved.status === 'OPEN') {
    const blockerId = resolved.id || resolved._id;
    await apiRequest(
      'POST',
      `${basePath}/tasks/${encodeURIComponent(task.id)}/blockers/${encodeURIComponent(blockerId)}/resolve`,
      {
        token: users.owner.token,
        body: { resolution: 'Đã cập nhật tài liệu API và chia sẻ cho cả nhóm.' },
      },
    );
  }
}

function extensionDate(task, extraDays) {
  const currentDueDate = task.dueDate ? Date.parse(task.dueDate) : Date.now();
  const base = Math.max(Number.isFinite(currentDueDate) ? currentDueDate : Date.now(), Date.now());
  return new Date(base + extraDays * 86_400_000).toISOString();
}

async function ensureDemoExtensions(users, projectId, pendingTask, decidedTask) {
  const basePath = `/api/work/projects/${encodeURIComponent(projectId)}`;
  const listRes = await apiRequest('GET', `${basePath}/extension-requests?limit=100`, {
    token: users.owner.token,
  });
  const requests = responseItems(listRes.data);

  if (!requests.some((request) => request.taskId === pendingTask.id)) {
    await apiRequest('POST', `${basePath}/tasks/${encodeURIComponent(pendingTask.id)}/extension-requests`, {
      token: users.member.token,
      body: {
        requestedDueDate: extensionDate(pendingTask, 7),
        reason: 'Cần thêm thời gian để hoàn thiện bộ kiểm thử tích hợp.',
      },
    });
  }

  let decided = requests.find((request) => request.taskId === decidedTask.id);
  if (!decided) {
    const created = await apiRequest('POST', `${basePath}/tasks/${encodeURIComponent(decidedTask.id)}/extension-requests`, {
      token: users.member.token,
      body: {
        requestedDueDate: extensionDate(decidedTask, 10),
        reason: 'Phụ thuộc API bên ngoài nên cần gia hạn thời gian xử lý.',
      },
    });
    decided = created.data;
  }
  if (decided.status === 'PENDING') {
    const requestId = decided.id || decided._id;
    await apiRequest(
      'POST',
      `${basePath}/tasks/${encodeURIComponent(decidedTask.id)}/extension-requests/${encodeURIComponent(requestId)}/decision`,
      { token: users.owner.token, body: { decision: 'APPROVED' } },
    );
  }
}

async function ensureDemoReport(ownerToken, projectId) {
  const basePath = `/api/analytics/projects/${encodeURIComponent(projectId)}/reports`;
  const title = 'Báo cáo tiến độ demo PTIT5';
  const listRes = await apiRequest('GET', `${basePath}?page=1&limit=50`, { token: ownerToken });
  let report = responseItems(listRes.data).find((item) => item.title === title);
  if (!report) {
    const created = await apiRequest('POST', basePath, {
      token: ownerToken,
      body: { type: 'PROJECT', title },
    });
    report = created.data;
  }

  const reportId = report.id || report._id;
  if (report.status === 'DRAFT') {
    const finalized = await apiRequest(
      'POST',
      `${basePath}/${encodeURIComponent(reportId)}/finalize`,
      { token: ownerToken, body: { revision: report.revision || 1 } },
    );
    report = { ...report, ...finalized.data };
  }
  if (report.status === 'FINALIZED') {
    await apiRequest(
      'POST',
      `${basePath}/${encodeURIComponent(reportId)}/publish`,
      { token: ownerToken, body: { revision: report.revision || 2 } },
    );
  }
}

async function seedSupportingPages(users, projectId) {
  const tasksRes = await apiRequest(
    'GET',
    `/api/work/projects/${encodeURIComponent(projectId)}/tasks?page=1&limit=100`,
    { token: users.owner.token },
  );
  const tasks = responseItems(tasksRes.data);
  const findTask = (needle) => tasks.find((task) => task.title?.includes(needle));
  const commentTask = findTask('Tối ưu hiệu năng');
  const pendingExtensionTask = findTask('Viết bộ Unit Test');
  const decidedExtensionTask = findTask('Khắc phục lỗi hiển thị');
  if (!commentTask || !pendingExtensionTask || !decidedExtensionTask) {
    throw new Error('Không tìm thấy đủ task mẫu để seed comments, blockers và extension requests.');
  }

  const requirementsRes = await apiRequest(
    'GET',
    `/api/work/projects/${encodeURIComponent(projectId)}/requirements?page=1&limit=100`,
    { token: users.owner.token },
  );
  const requirement = responseItems(requirementsRes.data)[0];
  if (!requirement) throw new Error('Không tìm thấy requirement mẫu để gắn evidence.');

  await ensureDemoComments(users, projectId, commentTask);
  await ensureDemoDocument(users.owner.token, projectId);
  await ensureDemoEvidence(users, projectId, commentTask, requirement);
  await ensureDemoBlockers(users, projectId, commentTask);
  await ensureDemoExtensions(users, projectId, pendingExtensionTask, decidedExtensionTask);
  await ensureDemoReport(users.owner.token, projectId);
}

async function seedBenchmarkProject(users, workspaceId, count) {
  const owner = users.owner;
  const project = await ensureProject(
    owner.token,
    workspaceId,
    BENCHMARK_PROJECT_NAME,
    BENCHMARK_PROJECT_IDENTIFIER,
    `Dự án kiểm thử hiệu năng với ${count} thẻ Kanban & ListView virtualization.`,
  );
  const projectId = project._id || project.id;
  await ensureProjectMember(owner.token, projectId, users.member);
  await ensureProjectMember(owner.token, projectId, users.viewer);

  const boardRes = await apiRequest('GET', `/api/work/projects/${encodeURIComponent(projectId)}/kanban`, {
    token: owner.token,
  });
  const columns = boardRes.data?.columns || [];
  const existingCount = columns.reduce((sum, col) => sum + (col.taskCount || 0), 0);
  const missing = Math.max(0, count - existingCount);
  if (missing === 0) {
    console.log(`- Dự án benchmark đã có sẵn ${existingCount} thẻ.`);
    return;
  }

  const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
  const inProgressCol = columns.find((c) => c.statusGroup === 'IN_PROGRESS');
  console.log(`- Đang tạo ${missing} thẻ benchmark cho dự án "${BENCHMARK_PROJECT_NAME}"...`);

  const batchSize = 10;
  for (let i = 0; i < missing; i += batchSize) {
    const batch = [];
    for (let j = i; j < Math.min(i + batchSize, missing); j++) {
      const idx = existingCount + j + 1;
      const assigneeId = idx % 2 === 0 ? users.member.id : users.owner.id;
      batch.push(
        (async () => {
          const res = await apiRequest('POST', `/api/work/projects/${encodeURIComponent(projectId)}/tasks`, {
            token: owner.token,
            body: {
              title: `Thẻ kiểm thử hiệu năng #${String(idx).padStart(3, '0')}`,
              description: `Dữ liệu benchmark tự động số ${idx} phục vụ đo React Profiler và List virtualization.`,
              priority: priorities[idx % priorities.length],
              startDate: formatDay(-2),
              dueDate: formatDay((idx % 14) + 1),
              assigneeId,
            },
          });
          if (idx % 3 === 0 && inProgressCol && res.data?.id) {
            await apiRequest(
              'PATCH',
              `/api/work/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(res.data.id)}/placement`,
              {
                token: owner.token,
                body: { version: res.data.version, targetColumnId: inProgressCol.id, beforeTaskId: null },
              },
            );
          }
        })(),
      );
    }
    await Promise.all(batch);
  }
  console.log(`- Đã hoàn tất tạo ${count} thẻ trong dự án "${BENCHMARK_PROJECT_NAME}".`);
}

async function main() {
  const { benchmarkCards } = parseArgs(process.argv.slice(2));
  console.log(`Đang kiểm tra kết nối API Gateway (${API_URL})...`);
  await waitForGateway();

  const users = {};
  for (const spec of DEMO_USERS) {
    users[spec.key] = await ensureUser(spec);
  }
  console.log('- Đã sẵn sàng 4 tài khoản demo (Owner, Member, Viewer và người được mời).');

  const workspace = await ensureWorkspace(users.owner.token);
  const workspaceId = workspace._id || workspace.id;
  console.log(`- Workspace: ${workspace.name} (${workspaceId})`);

  const project = await ensureProject(
    users.owner.token,
    workspaceId,
    DEMO_PROJECT_NAME,
    DEMO_PROJECT_IDENTIFIER,
    'Dự án mẫu Nhóm 5 phục vụ demo đầy đủ Kanban, phân quyền RBAC, Nhật ký, Báo cáo và Realtime.',
  );
  const projectId = project._id || project.id;
  console.log(`- Project: ${project.name} (${projectId})`);

  await ensureProjectMember(users.owner.token, projectId, users.member);
  await ensureProjectMember(users.owner.token, projectId, users.viewer);
  console.log('- Đã gán đầy đủ thành viên với 3 vai trò: OWNER, MEMBER, VIEWER.');

  await ensurePendingInvitation(users.owner.token, projectId, users.invitee);
  await ensurePreferences(users);
  const labelMap = await ensureLabels(users.owner.token, projectId);
  await ensureRequirements(users.owner.token, projectId);
  await seedDemoTasks(users, projectId, labelMap);
  await seedSupportingPages(users, projectId);

  if (benchmarkCards > 0) {
    await seedBenchmarkProject(users, workspaceId, benchmarkCards);
  }

  console.log('\n==============================================================');
  console.log(' SEED DỮ LIỆU MẪU THÀNH CÔNG - PTIT GROUPWORK (NHÓM 5)');
  console.log('==============================================================');
  console.log('Vai trò                 | Email                      | Mật khẩu');
  console.log('------------------------|----------------------------|-----------');
  for (const u of DEMO_USERS) {
    console.log(`${u.role.padEnd(23)} | ${u.email.padEnd(26)} | ${u.password}`);
  }
  console.log('==============================================================');
  console.log('Truy cập giao diện web tại: http://localhost:5173');
}

main().catch((error) => {
  console.error('Lỗi khi chạy seed dữ liệu mẫu:', error.message);
  process.exit(1);
});

