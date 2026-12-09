const API_URL = (process.env.API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Ptit@2026';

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
  if (existing.length > 0) return existing;

  const created = [];
  for (const req of DEFAULT_REQUIREMENTS) {
    const res = await apiRequest('POST', `/api/work/projects/${encodeURIComponent(projectId)}/requirements`, {
      token: ownerToken,
      body: req,
    });
    created.push(res.data);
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
  const totalExisting = columns.reduce((sum, col) => sum + (col.taskCount || 0), 0);
  if (totalExisting >= 8) {
    console.log(`- Dự án mẫu đã có sẵn ${totalExisting} công việc, bỏ qua tạo trùng.`);
    return;
  }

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

  for (const spec of specs) {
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

  console.log(`- Đã tạo ${specs.length} công việc mẫu (đủ 4 cột To Do / In Progress / Review / Done).`);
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
  console.log('- Đã sẵn sàng 3 tài khoản demo (Owner, Member, Viewer).');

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

  const labelMap = await ensureLabels(users.owner.token, projectId);
  await ensureRequirements(users.owner.token, projectId);
  await seedDemoTasks(users, projectId, labelMap);

  if (benchmarkCards > 0) {
    await seedBenchmarkProject(users, workspaceId, benchmarkCards);
  }

  console.log('\n==============================================================');
  console.log(' SEED DỮ LIỆU MẪU THÀNH CÔNG - PTIT GROUPWORK (NHÓM 5)');
  console.log('==============================================================');
  console.log('Vai trò | Email                      | Mật khẩu');
  console.log('--------|----------------------------|-----------');
  for (const u of DEMO_USERS) {
    console.log(`${u.role.padEnd(7)} | ${u.email.padEnd(26)} | ${u.password}`);
  }
  console.log('==============================================================');
  console.log('Truy cập giao diện web tại: http://localhost:5173');
}

main().catch((error) => {
  console.error('Lỗi khi chạy seed dữ liệu mẫu:', error.message);
  process.exit(1);
});

