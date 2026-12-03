/**
 * End-to-end smoke for Evidence #48–51 through the API Gateway.
 * Seeds a project for admin@ / member@, then exercises list/submit/edit/withdraw/replace/review.
 *
 * Usage: node scripts/evidence-e2e.mjs
 */
import { createRequire } from 'node:module';
const require = createRequire(
  new URL('../../../BE/group-work-backend/board-service/package.json', import.meta.url),
);
const { MongoClient, ObjectId } = require('mongodb');
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GATEWAY = process.env.GATEWAY_URL || 'http://localhost:3000';
const MONGO =
  process.env.MONGO_URI ||
  'mongodb://dev:dev@localhost:27017/?authSource=admin&replicaSet=rs0&directConnection=true';
const OWNER = { email: 'admin@ptit.edu.vn', password: 'Admin123@' };
const MEMBER = { email: 'member@ptit.edu.vn', password: 'Member123@' };
const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, 'evidence-e2e-result.json');

function log(status, label, body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  console.log(`${status}  ${label}  ${text.slice(0, 220)}`);
}

async function login({ email, password }) {
  const res = await fetch(`${GATEWAY}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`login ${email}: ${JSON.stringify(json)}`);
  const data = json.data || json;
  return {
    token: data.accessToken,
    userId: data.user?.id || data.user?._id,
  };
}

async function api(token, method, path, body, isForm = false) {
  const headers = { Authorization: `Bearer ${token}` };
  let payload = body;
  if (body && !isForm) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${GATEWAY}${path}`, { method, headers, body: payload });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json, text };
}

async function seed(ownerId, memberId) {
  const client = new MongoClient(MONGO);
  await client.connect();
  const ws = client.db('ptit_groupwork');
  const work = client.db('ptit_groupwork_work');
  const projectId = new ObjectId();
  const pid = projectId.toString();
  await ws.collection('projects').insertOne({
    _id: projectId,
    name: 'Minh chung FE Demo',
    workspaceId: 'ws-demo',
    status: 'ACTIVE',
    deletedAt: null,
    createdAt: new Date(),
  });
  await ws.collection('project_members').insertMany([
    { projectId: pid, userId: ownerId, role: 'OWNER', deletedAt: null },
    { projectId: pid, userId: memberId, role: 'MEMBER', deletedAt: null },
  ]);
  await ws.collection('project_evidence_policies').updateOne(
    { projectId: pid },
    { $set: { projectId: pid, mode: 'OPTIONAL' } },
    { upsert: true },
  );

  // Ensure a default kanban board so task creation can place a card.
  await work.collection('project_kanban').updateOne(
    { projectId: pid },
    {
      $setOnInsert: {
        projectId: pid,
        columns: [
          { id: 'column-backlog', title: 'Backlog', order: 0 },
          { id: 'column-todo', title: 'To Do', order: 1 },
          { id: 'column-progress', title: 'In Progress', order: 2 },
          { id: 'column-review', title: 'In Review', order: 3 },
          { id: 'column-done', title: 'Done', order: 4 },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );
  await client.close();
  return pid;
}

async function main() {
  const owner = await login(OWNER);
  const member = await login(MEMBER);
  log(200, 'login owner/member', { ownerId: owner.userId, memberId: member.userId });

  const projectId = await seed(owner.userId, member.userId);
  log(201, 'seeded project', { projectId });

  const mine = await api(owner.token, 'GET', '/api/workspaces/projects/mine');
  log(mine.status, 'projects/mine', mine.json);

  const req = await api(owner.token, 'POST', `/api/work/projects/${projectId}/requirements`, {
    title: 'Có biên bản nghiệm thu',
    description: 'Đính kèm biên bản có chữ ký',
    priority: 'HIGH',
  });
  log(req.status, 'create requirement', req.json);
  const requirementId = req.json?.id || req.json?.data?.id;
  if (!requirementId) throw new Error('requirement create failed');

  const task = await api(owner.token, 'POST', `/api/work/projects/${projectId}/tasks`, {
    title: 'Chuẩn bị biên bản minh chứng',
    description: 'Task cho luồng FE #48-51',
    priority: 'MEDIUM',
    startDate: '2026-12-01',
    dueDate: '2026-12-20',
    assigneeId: member.userId,
  });
  log(task.status, 'create task', task.json);
  const taskId = task.json?.id || task.json?._id || task.json?.data?.id;
  if (!taskId) throw new Error(`task create failed: ${task.text}`);

  // #48 list (empty)
  const empty = await api(member.token, 'GET', `/api/work/projects/${projectId}/evidence?page=1&limit=20`);
  log(empty.status, 'list empty', empty.json);

  // #49 submit link (member)
  const submitted = await api(member.token, 'POST', `/api/work/projects/${projectId}/evidence/link`, {
    title: 'Biên bản họp sprint',
    description: 'Link Google Drive',
    url: 'https://example.com/bien-ban.pdf',
    taskId,
    requirementIds: [requirementId],
  });
  log(submitted.status, 'submit link', submitted.json);
  const evidenceId = submitted.json?.id;
  if (!evidenceId) throw new Error('submit failed');

  // #48 list + filter
  const listed = await api(member.token, 'GET', `/api/work/projects/${projectId}/evidence?status=SUBMITTED&taskId=${taskId}`);
  log(listed.status, 'list filtered', listed.json);

  // #50 update while SUBMITTED
  const updated = await api(member.token, 'PATCH', `/api/work/projects/${projectId}/evidence/${evidenceId}`, {
    title: 'Biên bản họp sprint (bản sửa)',
    description: 'Đã bổ sung chữ ký',
  });
  log(updated.status, 'update', updated.json);

  // #51 Owner needs supplement
  const needs = await api(owner.token, 'POST', `/api/work/projects/${projectId}/evidence/${evidenceId}/reviews`, {
    decision: 'NEEDS_SUPPLEMENT',
    comment: 'Thiếu chữ ký của Owner dự án',
  });
  log(needs.status, 'needs supplement', needs.json);

  // Member edits after supplement request
  const resubmit = await api(member.token, 'PATCH', `/api/work/projects/${projectId}/evidence/${evidenceId}`, {
    description: 'Đã có đủ chữ ký Owner',
  });
  log(resubmit.status, 'resubmit after supplement', resubmit.json);

  // #51 Owner approves
  const approved = await api(owner.token, 'POST', `/api/work/projects/${projectId}/evidence/${evidenceId}/reviews`, {
    decision: 'APPROVED',
    comment: 'Đạt. Xác nhận minh chứng không hoàn thành task.',
  });
  log(approved.status, 'approve', approved.json);

  // #50 replace approved
  const replaced = await api(member.token, 'POST', `/api/work/projects/${projectId}/evidence/${evidenceId}/replacements`, {
    title: 'Biên bản họp sprint (thay thế)',
    description: 'Bản cuối',
    url: 'https://example.com/bien-ban-v2.pdf',
  });
  log(replaced.status, 'replace', replaced.json);
  const replacementId = replaced.json?.id;

  // withdraw a fresh submission
  const other = await api(member.token, 'POST', `/api/work/projects/${projectId}/evidence/link`, {
    title: 'Minh chứng sẽ rút',
    url: 'https://example.com/withdraw.pdf',
    taskId,
  });
  const withdrawId = other.json?.id;
  const withdrawn = await api(
    member.token,
    'POST',
    `/api/work/projects/${projectId}/evidence/${withdrawId}/withdraw`,
  );
  log(withdrawn.status, 'withdraw', withdrawn.json);

  // Viewer-like: member cannot review
  const forbidden = await api(member.token, 'POST', `/api/work/projects/${projectId}/evidence/${replacementId}/reviews`, {
    decision: 'APPROVED',
  });
  log(forbidden.status, 'member review forbidden', forbidden.json);

  // Detail + history
  const detail = await api(owner.token, 'GET', `/api/work/projects/${projectId}/evidence/${evidenceId}`);
  log(detail.status, 'detail/history', {
    status: detail.json?.status,
    version: detail.json?.version,
    history: detail.json?.history?.length,
    replacedBy: detail.json?.replacedBy,
  });

  const result = {
    ok: true,
    projectId,
    requirementId,
    taskId,
    evidenceId,
    replacementId,
    owner: OWNER.email,
    member: MEMBER.email,
    feUrl: `http://localhost:5173/projects/${projectId}/evidence`,
  };
  mkdirSync(__dirname, { recursive: true });
  writeFileSync(OUT, JSON.stringify(result, null, 2));
  console.log('\nREADY');
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
