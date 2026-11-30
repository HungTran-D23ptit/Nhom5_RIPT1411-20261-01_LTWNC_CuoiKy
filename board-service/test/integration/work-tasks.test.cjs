const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createServer } = require('node:http');
const test = require('node:test');
const { MongoClient, ObjectId } = require('mongodb');

const replicaUri = process.env.WORK_TASK_TEST_MONGO_URI;

test('Work tasks through Gateway with a real MongoDB replica set', { skip: !replicaUri }, async (t) => {
  const client = new MongoClient(replicaUri, { serverSelectionTimeoutMS: 1500 });
  await client.connect();
  const hello = await client.db('admin').command({ hello: 1 });
  assert.ok(hello.setName && hello.isWritablePrimary, 'Use an isolated writable MongoDB replica set');

  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const workName = `work_test_${suffix}`;
  const workspaceName = `workspace_test_${suffix}`;
  const reportsName = `reports_test_${suffix}`;
  const uri = (name) => {
    const value = new URL(replicaUri);
    value.pathname = `/${name}`;
    return value.toString();
  };
  const work = client.db(workName);
  const workspace = client.db(workspaceName);
  const reports = client.db(reportsName);
  const project = 'main-project';
  const otherProject = 'other-project';
  const reportProject = 'report-project';
  const apps = [];
  const auth = createServer((req, res) => {
    try {
      const user = jwt.verify(req.headers.authorization.slice(7), secret);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: { valid: true, user: { id: user.id, role: 'USER', tokenType: 'AccessToken' } } }));
    } catch {
      res.writeHead(401).end();
    }
  });
  t.after(async () => {
    for (const app of apps.reverse()) await app.close();
    if (auth.listening) {
      auth.closeAllConnections();
      await new Promise((resolve) => auth.close(resolve));
    }
    try {
      for (const db of [reports, workspace, work]) await db.dropDatabase();
    } finally {
      await client.close();
    }
  });

  const { NestFactory } = require('@nestjs/core');
  const { ValidationPipe } = require('@nestjs/common');
  const jwt = require('../../../api-gateway/node_modules/jsonwebtoken');
  const secret = 'work-task-test-secret';
  await new Promise((resolve) => auth.listen(0, '127.0.0.1', resolve));
  process.env.JWT_SECRET = secret;
  process.env.AUTH_SERVICE_URL = `http://127.0.0.1:${auth.address().port}`;
  process.env.REDIS_URL = 'redis://127.0.0.1:1';
  process.env.WORK_MONGO_URI = uri(workName);
  process.env.TASK_REPORTS_DB = reportsName;
  process.env.ACTIVITY_OUTBOX_INTERVAL_MS = '0';
  process.env.ACTIVITY_SERVICE_URL = 'http://127.0.0.1:1';
  process.env.NODE_ENV = 'test';

  await workspace.collection('project_members').insertMany([
    { projectId: project, userId: 'owner', role: 'OWNER' },
    { projectId: project, userId: 'alice', role: 'MEMBER' },
    { projectId: project, userId: 'bob', role: 'MEMBER' },
    { projectId: project, userId: 'viewer', role: 'VIEWER' },
    { projectId: project, userId: 'departed', role: 'MEMBER', deletedAt: new Date() },
    { projectId: otherProject, userId: 'owner', role: 'OWNER' },
    { projectId: otherProject, userId: 'outsider', role: 'MEMBER' },
    { projectId: reportProject, userId: 'owner', role: 'OWNER' },
  ]);
  await work.collection('tasks').insertMany([
    { _id: 'legacy', projectId: project, code: 'TASK-000041', title: 'Legacy',
      status: 'TODO', assigneeIds: ['alice', 'bob'], dueDate: new Date('2026-12-01T01:00:00Z') },
    { _id: 'other-task', projectId: otherProject, status: 'TODO', dueDate: new Date('2026-12-01T01:00:00Z') },
  ]);

  async function start(factory, appModule, setup) {
    const app = await factory.create(appModule, { logger: false, abortOnError: false });
    apps.push(app);
    if (setup) setup(app);
    await app.listen(0, '127.0.0.1');
    return app.getUrl();
  }

  const workspaceFactory = require('../../../workspace-service/node_modules/@nestjs/core').NestFactory;
  process.env.MONGO_URI = uri(workspaceName);
  process.env.WORKSPACE_SERVICE_URL = await start(workspaceFactory, require('../../../workspace-service/dist/app.module').AppModule);
  const boardModule = require('../../dist/app.module').AppModule;
  process.env.BOARD_SERVICE_URL = await start(NestFactory, boardModule, (app) => {
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  });
  const analyticsFactory = require('../../../analytics-service/node_modules/@nestjs/core').NestFactory;
  const analyticsCommon = require('../../../analytics-service/node_modules/@nestjs/common');
  const { AnalyticsPermissionsService, ANALYTICS_PERMISSIONS } =
    require('../../../analytics-service/dist/common/access/analytics-permissions.service');
  process.env.MONGO_URI = uri(reportsName);
  const analyticsModule = require('../../../analytics-service/dist/app/app.module').AppModule;
  process.env.ANALYTICS_SERVICE_URL = await start(analyticsFactory, analyticsModule, (app) => {
    app.useGlobalPipes(new analyticsCommon.ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
    // Exercise real snapshot persistence without changing the separate permissions integration.
    app.get(AnalyticsPermissionsService).resolve = async () => ({ mode: 'integrated', permissions: ANALYTICS_PERMISSIONS });
  });
  const gatewayFactory = require('../../../api-gateway/node_modules/@nestjs/core').NestFactory;
  const gateway = await start(gatewayFactory, require('../../../api-gateway/dist/app.module').AppModule);

  async function api(method, path, options = {}) {
    const { user = 'owner', body, status, projectId = project } = options;
    const token = jwt.sign({ id: user }, secret);
    const url = path.startsWith('/api/') ? path : `/api/work/projects/${projectId}${path}`;
    const response = await fetch(gateway + url, {
      method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = response.status === 204 ? undefined : await response.json();
    if (status) assert.equal(response.status, status, `${method} ${url}: ${JSON.stringify(data)}`);
    return { status: response.status, body: data };
  }

  const dates = { startDate: '2026-12-01', dueDate: '2026-12-01' };
  const create = async (title, options) => (await api('POST', '/tasks', { body: { title, ...dates }, status: 201, ...options })).body;
  const detail = async (id, user) => (await api('GET', `/tasks/${id}`, { user, status: 200 })).body;
  const assign = (id, version, assigneeId, options = {}) =>
    api('PATCH', `/tasks/${id}/assignee`, { body: { version, assigneeId }, status: 200, ...options });
  const reopen = (id, version, options = {}) =>
    api('POST', `/tasks/${id}/reopen`, { body: { version, reason: 'Follow-up work' }, status: 200, ...options });
  const remove = (id, version, options = {}) => api('DELETE', `/tasks/${id}?version=${version}`, options);

  const legacy = await detail('legacy', 'viewer');
  assert.deepEqual(legacy.assigneeIds, ['alice', 'bob']);
  assert.equal(legacy.version, 1);
  const normalized = await assign('legacy', 1, 'bob');
  assert.deepEqual(normalized.body.assigneeIds, ['bob']);
  const migrated = (await api('GET', '/tasks/other-task', { projectId: otherProject, status: 200 })).body;
  assert.equal(migrated.version, 1);
  assert.match(migrated.code, /^TASK-[0-9]{6,}$/);

  await api('POST', '/tasks', { user: 'viewer', body: { title: 'Denied', ...dates }, status: 403 });
  for (const dueDate of ['2026-11-30', '2026-02-30']) {
    await api('POST', '/tasks', { body: { title: 'Invalid', ...dates, dueDate }, status: 400 });
  }

  const tasks = await Promise.all(Array.from({ length: 8 }, (_, index) => create(`Task ${index}`, { user: 'alice' })));
  assert.equal(new Set(tasks.map((task) => task.code)).size, tasks.length);
  assert.ok(tasks.every((task) => Number(task.code.split('-')[1]) > 41));
  const task = tasks[0];
  await api('GET', `/tasks/${task.id}`, { projectId: otherProject, status: 404 });
  await api('PATCH', `/tasks/${task.id}`, { user: 'alice', body: { version: 1, priority: 'HIGH' }, status: 403 });
  const edits = await Promise.all(['First edit', 'Second edit'].map((title) =>
    api('PATCH', `/tasks/${task.id}`, { user: 'alice', body: { version: 1, title } })));
  assert.deepEqual(edits.map((result) => result.status).sort(), [200, 409]);
  assert.equal(edits.find((result) => result.status === 409).body.currentVersion, 2);
  assert.equal(edits.find((result) => result.status === 409).body.code, 'TASK_VERSION_CONFLICT');
  await api('PATCH', `/tasks/${task.id}`, { body: { version: 2, dueDate: dates.dueDate }, status: 400 });
  for (const user of ['viewer', 'departed', 'outsider']) await assign(task.id, 2, user, { status: 403 });
  await assign(task.id, 2, 'bob', { user: 'bob', status: 403 });
  await assign(task.id, 2, 'alice', { user: 'alice' });
  const same = await assign(task.id, 3, 'alice', { user: 'alice' });
  assert.equal(same.body.version, 3);

  const result = await api('POST', `/tasks/${task.id}/results`, { user: 'alice', body: { summary: 'Alice finished' }, status: 201 });
  assert.equal(result.body.assigneeIdAtSubmission, 'alice');
  assert.equal(result.body.dueDateAtSubmission, '2026-12-01T16:59:59.999Z');
  await api('POST', `/tasks/${task.id}/results/${result.body.id}/reviews`, { body: { decision: 'APPROVED' }, status: 200 });
  assert.equal((await detail(task.id)).completedByUserId, 'alice');
  const mainReport = '/api/analytics/projects/main-project/reports';
  const snapshot = await api('POST', mainReport, { body: { type: 'PROJECT', title: 'Before handover' }, status: 201 });
  const snapshotId = snapshot.body.data?._id ?? snapshot.body.data?.id ?? snapshot.body._id;
  assert.ok(snapshotId);
  await reopen(task.id, 5);
  await assign(task.id, 6, 'bob');
  const retained = await api('GET', `/tasks/${task.id}/results/${result.body.id}`, { status: 200 });
  assert.equal(retained.body.submittedBy, 'alice');
  assert.equal(retained.body.assigneeIdAtSubmission, 'alice');
  const saved = await reports.collection('reports').findOne({ _id: new ObjectId(snapshotId) });
  assert.equal(saved.snapshot.tasks.find((item) => item.id === task.id).assigneeId, 'alice');
  assert.equal((await detail(task.id)).assigneeId, 'bob');
  assert.equal((await detail(task.id)).completedByUserId, null);
  const history = (await api('GET', `/tasks/${task.id}/history?limit=20`, { user: 'viewer', status: 200 })).body.items;
  assert.deepEqual(history.map((entry) => entry.action), [
    'REASSIGNED', 'REOPENED', 'RESULT_APPROVED', 'RESULT_SUBMITTED', 'ASSIGNED', 'UPDATED', 'CREATED',
  ]);
  assert.deepEqual(history[0].changes.assignees, { before: ['alice'], after: ['bob'] });
  assert.equal(history[0].occurredAt, (await detail(task.id)).assignedAt);
  assert.equal(history[1].reason, 'Follow-up work');

  await work.collection('tasks').insertMany([
    { _id: 'predecessor', projectId: project, status: 'DONE', assigneeId: 'alice' },
    { _id: 'dependent', projectId: project, status: 'IN_PROGRESS', assigneeId: 'alice', dependsOnTaskIds: ['predecessor'] },
    { _id: 'leaf', projectId: project, status: 'COMPLETED', dependsOnTaskIds: ['dependent'] },
    { _id: 'blocked', projectId: project, status: 'DONE', dependsOnTaskIds: ['missing'] },
  ]);
  const pending = await api('POST', '/tasks/dependent/results', { user: 'alice', body: { summary: 'Waiting for review' }, status: 201 });
  const blockedReopen = await reopen('predecessor', 1, { status: 409 });
  assert.deepEqual(blockedReopen.body.completedDependentTaskIds, ['leaf']);
  const missing = await reopen('blocked', 1, { status: 409 });
  assert.deepEqual(missing.body.blockedByTaskIds, ['missing']);
  await work.collection('tasks').updateOne({ _id: 'leaf' }, { $set: { status: 'IN_PROGRESS' } });
  const reopened = await reopen('predecessor', 1);
  assert.deepEqual(reopened.body.affectedTaskIds, ['dependent']);
  const dependent = await detail('dependent');
  assert.equal(dependent.status, 'REVIEW');
  assert.deepEqual(dependent.blockedByTaskIds, ['predecessor']);
  const dependency = await remove('predecessor', 2, { status: 409 });
  assert.deepEqual(dependency.body.blockers, [{ type: 'DEPENDENT_TASKS', count: 1, taskIds: ['dependent'] }]);
  const pendingReview = `/tasks/dependent/results/${pending.body.id}/reviews`;
  await api('POST', pendingReview, { body: { decision: 'APPROVED' }, status: 409 });
  const prerequisiteResult = await api('POST', '/tasks/predecessor/results', {
    user: 'alice', body: { summary: 'Prerequisite is done again' }, status: 201,
  });
  await api('POST', `/tasks/predecessor/results/${prerequisiteResult.body.id}/reviews`, {
    body: { decision: 'APPROVED' }, status: 200,
  });
  await api('POST', pendingReview, { body: { decision: 'APPROVED' }, status: 200 });

  const free = await create('Removable');
  await remove(free.id, 1, { status: 204 });
  await api('GET', `/tasks/${free.id}`, { status: 404 });
  await api('GET', `/tasks/${free.id}/history`, { user: 'viewer', status: 404 });
  const deleted = await api('GET', `/tasks/${free.id}/history`, { status: 200 });
  assert.equal(deleted.body.items[0].action, 'DELETED');
  const calendar = (await api('GET', '/task-calendar?from=2026-12-01&to=2026-12-01', { user: 'viewer', status: 200 })).body;
  assert.equal(calendar.items.find((item) => item.id === 'legacy').startDate, '2026-12-01');
  assert.ok(!calendar.items.some((item) => ['other-task', free.id].includes(item.id)));

  const withReferences = await create('Has links');
  await work.collection('requirements').insertOne({ _id: 'requirement', projectId: project });
  const evidence = await api('POST', '/evidence/link', { body: {
    title: 'Evidence', taskId: withReferences.id, url: 'https://example.test/evidence', requirementIds: ['requirement'],
  }, status: 201 });
  assert.ok(evidence.body.id);
  const evidenceBlock = await remove(withReferences.id, 2, { status: 409 });
  assert.deepEqual(evidenceBlock.body.blockers.map((entry) => entry.type), ['REQUIREMENTS', 'EVIDENCE']);
  const resultBlock = await remove(task.id, 7, { status: 409 });
  assert.deepEqual(resultBlock.body.blockers.map((entry) => entry.type), ['TASK_RESULTS', 'REPORTS']);

  const evidenceRace = await create('Evidence race');
  const [attachRace, deleteRace] = await Promise.all([
    api('POST', '/evidence/link', { body: {
      title: 'Concurrent evidence', taskId: evidenceRace.id, url: 'https://example.test/evidence',
    } }),
    remove(evidenceRace.id, 1),
  ]);
  if (deleteRace.status === 204) assert.equal(attachRace.status, 404);
  else {
    assert.equal(attachRace.status, 201);
    assert.equal(deleteRace.body.code, 'TASK_VERSION_CONFLICT');
    await remove(evidenceRace.id, 2, { status: 409 });
  }

  const reportTask = await create('Report race', { projectId: reportProject });
  const [raceReport, raceDelete] = await Promise.all([
    api('POST', `/api/analytics/projects/${reportProject}/reports`, { body: { type: 'PROJECT', title: 'Concurrent snapshot' } }),
    remove(reportTask.id, 1, { projectId: reportProject }),
  ]);
  if (raceDelete.status === 204) assert.ok([409, 422].includes(raceReport.status));
  else {
    assert.equal(raceReport.status, 201);
    assert.equal(raceDelete.body.blockers[0].type, 'REPORTS');
  }

  const rollback = await create('Rollback test', { user: 'alice' });
  await assign(rollback.id, 1, 'alice', { user: 'alice' });
  await work.command({ collMod: 'task_history', validator: { $nor: [{ taskId: rollback.id, action: 'RESULT_SUBMITTED' }] } });
  await api('POST', `/tasks/${rollback.id}/results`, { user: 'alice', body: { summary: 'Must roll back' }, status: 500 });
  const unchanged = await detail(rollback.id);
  assert.equal(unchanged.status, 'TODO');
  assert.equal(unchanged.version, 2);
  assert.equal(await work.collection('task_results').countDocuments({ taskId: rollback.id }), 0);
});
