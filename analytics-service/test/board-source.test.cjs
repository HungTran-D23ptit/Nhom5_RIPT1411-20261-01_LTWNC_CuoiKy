const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Types } = require('mongoose');
const { mapWorkTasks } = require('../dist/modules/analysis/board-task.source');
const { AnalysisSource } = require('../dist/modules/analysis/analysis.module');
const { validateSourceTasks, calculateOverview } = require('../dist/modules/analysis/analysis.calculator');

const due = new Date('2026-11-25T10:00:00Z');

function fixtures() {
  const doneId = new Types.ObjectId();
  return {
    doneId,
    tasks: [
      { _id: doneId, title: '  Thiết kế API  ', status: 'DONE', priority: 'high', dueDate: due, createdAt: new Date('2026-11-20T02:00:00Z'), assigneeId: 'u1', assigneeIds: ['u1'] },
      { _id: 'review-1', status: 'REVIEW', dueDate: due, assigneeIds: ['u2'] },
      { _id: 'completed-1', status: 'COMPLETED', dueDate: due, assigneeId: 'u2' },
      { _id: 'todo-default', dueDate: due, assigneeId: 'u1' },
      { _id: 'multi', status: 'TODO', dueDate: due, assigneeId: 'u1', assigneeIds: ['u2'] },
      { _id: 'nobody', status: 'TODO', dueDate: due, assigneeIds: [] },
      { _id: 'no-due', status: 'TODO', assigneeId: 'u1' },
      { _id: 'weird', status: 'ARCHIVED', dueDate: due, assigneeId: 'u1' },
    ],
    results: [
      { taskId: doneId.toHexString(), attempt: 1, status: 'APPROVED', createdAt: new Date('2026-11-24T00:00:00Z'), review: { reviewedAt: new Date('2026-11-24T01:00:00Z') } },
      { taskId: doneId.toHexString(), attempt: 2, status: 'APPROVED', createdAt: new Date('2026-11-26T16:00:00Z'), review: { reviewedAt: new Date('2026-11-27T01:15:00Z') } },
      { taskId: 'review-1', attempt: 1, status: 'PENDING', createdAt: new Date('2026-11-25T09:30:00Z'), review: null },
    ],
  };
}

test('mapWorkTasks maps Board tasks + task_results without inventing timestamps', () => {
  const { doneId, tasks, results } = fixtures();
  const { tasks: mapped, sourceQuality } = mapWorkTasks(tasks, results);
  const byId = Object.fromEntries(mapped.map((t) => [t.id, t]));

  assert.deepEqual(Object.keys(byId).sort(), [doneId.toHexString(), 'completed-1', 'review-1', 'todo-default'].sort());
  const done = byId[doneId.toHexString()];
  assert.equal(done.title, 'Thiết kế API');
  assert.equal(done.priority, 'HIGH');
  assert.equal(done.status, 'DONE');
  assert.equal(done.assigneeId, 'u1');
  assert.deepEqual(done.approvedSubmission, {
    submittedAt: '2026-11-26T16:00:00.000Z',
    dueAt: due.toISOString(),
    approvedAt: '2026-11-27T01:15:00.000Z',
  });
  assert.equal(byId['review-1'].status, 'IN_REVIEW');
  assert.equal(byId['review-1'].assigneeId, 'u2');
  assert.deepEqual(byId['review-1'].currentSubmission, { submittedAt: '2026-11-25T09:30:00.000Z', dueAt: due.toISOString() });
  assert.equal(byId['completed-1'].status, 'DONE');
  assert.equal(byId['completed-1'].approvedSubmission, undefined, 'DONE without APPROVED result must not get a fabricated submission');
  assert.equal(byId['todo-default'].status, 'TODO');
  assert.equal(byId['todo-default'].createdAt, undefined);

  assert.equal(sourceQuality.dueHistoryUnavailable, false);
  assert.equal(sourceQuality.sourceExcludedCount, 4);
  assert.deepEqual(
    Object.fromEntries(sourceQuality.sourceExcludedTasks.map((e) => [e.taskId, e.reason])),
    { multi: 'MULTIPLE_ASSIGNEES', nobody: 'UNASSIGNED', 'no-due': 'MISSING_DUE_DATE', weird: 'UNSUPPORTED_STATUS' },
  );

  // Mapped tasks pass the strict validator and the late approved attempt scores 8 (30h late).
  const validated = validateSourceTasks(mapped);
  const overview = calculateOverview(validated);
  assert.equal(overview.total, 4);
  assert.equal(overview.done, 2);
  assert.equal(overview.approvedTaskAverage, 8);
  assert.equal(overview.missingApprovedSubmissionCount, 1);
});

test('submission due date is the one in effect at submission time (dueDateHistory)', () => {
  const original = new Date('2026-12-05T10:00:00Z');
  const extended = new Date('2026-12-10T10:00:00Z');
  const history = [
    { previousDueDate: original, newDueDate: extended, changedAt: new Date('2026-12-04T00:00:00Z'), changedBy: 'owner', reason: 'r' },
  ];
  const lateHistory = [
    { previousDueDate: original, newDueDate: extended, changedAt: new Date('2026-12-09T00:00:00Z'), changedBy: 'owner', reason: 'r' },
  ];
  const approved = (taskId, submittedAt) => ({ taskId, attempt: 1, status: 'APPROVED', createdAt: new Date(submittedAt), review: { reviewedAt: new Date('2026-12-09T12:00:00Z') } });
  const { tasks } = mapWorkTasks(
    [
      { _id: 'ext-before', status: 'DONE', dueDate: extended, dueDateHistory: history, assigneeId: 'u1' },
      { _id: 'ext-after', status: 'DONE', dueDate: extended, dueDateHistory: lateHistory, assigneeId: 'u1' },
      { _id: 'no-history', status: 'DONE', dueDate: original, assigneeId: 'u1' },
      { _id: 'pending', status: 'REVIEW', dueDate: extended, dueDateHistory: history, assigneeId: 'u1' },
    ],
    [
      approved('ext-before', '2026-12-08T00:00:00Z'),
      approved('ext-after', '2026-12-08T00:00:00Z'),
      approved('no-history', '2026-12-08T00:00:00Z'),
      { taskId: 'pending', attempt: 1, status: 'PENDING', createdAt: new Date('2026-12-03T00:00:00Z') },
    ],
  );
  const byId = Object.fromEntries(tasks.map((t) => [t.id, t]));
  // Gia hạn được duyệt (04/12) trước khi nộp (08/12): áp dụng hạn mới 10/12 -> đúng hạn.
  assert.equal(byId['ext-before'].approvedSubmission.dueAt, extended.toISOString());
  // Gia hạn duyệt sau khi nộp (09/12): lần nộp 08/12 vẫn theo hạn cũ 05/12 -> trễ.
  assert.equal(byId['ext-after'].approvedSubmission.dueAt, original.toISOString());
  assert.equal(byId['ext-after'].dueAt, extended.toISOString(), 'current task due date stays the latest');
  assert.equal(byId['no-history'].approvedSubmission.dueAt, original.toISOString());
  // Nộp 03/12 trước khi gia hạn: tính theo hạn cũ.
  assert.equal(byId.pending.currentSubmission.dueAt, original.toISOString());

  const overview = calculateOverview(validateSourceTasks(tasks));
  assert.equal(overview.scoredTaskCount, 3);
});

function fakeConnection(state) {
  return {
    db: {
      collection(name) {
        return {
          find(filter, options) {
            state.queries.push({ name, filter, options });
            if (state.fail) throw new Error('boom');
            return { toArray: async () => (name === 'tasks' ? state.tasks : state.results) };
          },
        };
      },
    },
  };
}

const integratedConfig = { get: (key) => ({ ANALYTICS_DEV_MODE: false, NODE_ENV: 'production' })[key] };

test('AnalysisSource reads tasks and task_results of the project from the work connection', async () => {
  const { tasks, results } = fixtures();
  const projectId = new Types.ObjectId().toHexString();
  const state = { queries: [], tasks, results };
  const source = new AnalysisSource(integratedConfig, fakeConnection(state));
  const loaded = await source.load(projectId);

  assert.equal(loaded.tasks.length, 4);
  assert.equal(loaded.sourceQuality.sourceExcludedCount, 4);
  const [taskQuery, resultQuery] = state.queries;
  assert.equal(taskQuery.name, 'tasks');
  assert.equal(taskQuery.filter.deletedAt, null);
  assert.equal(taskQuery.filter.projectId.$in.length, 2, 'matches string and ObjectId projectId');
  assert.equal(taskQuery.options.maxTimeMS, 1500);
  assert.equal(resultQuery.name, 'task_results');
  assert.deepEqual(resultQuery.filter.status, { $in: ['PENDING', 'APPROVED'] });
  assert.equal(resultQuery.filter.taskId.$in.length, tasks.length);
});

test('AnalysisSource skips task_results query for empty projects and fails closed on DB errors', async () => {
  const empty = { queries: [], tasks: [], results: [] };
  const loaded = await new AnalysisSource(integratedConfig, fakeConnection(empty)).load('p-empty');
  assert.deepEqual(loaded.tasks, []);
  assert.equal(empty.queries.length, 1);

  await assert.rejects(
    new AnalysisSource(integratedConfig, fakeConnection({ queries: [], fail: true })).load('p'),
    (err) => err.getStatus() === 503,
  );
  await assert.rejects(new AnalysisSource(integratedConfig, undefined).load('p'), (err) => err.getStatus() === 503);
});

test('development fixture stays limited to demo-analytics and never touches the work DB', async () => {
  const devConfig = { get: (key) => ({ ANALYTICS_DEV_MODE: true, NODE_ENV: 'development' })[key] };
  const state = { queries: [], tasks: [], results: [] };
  const loaded = await new AnalysisSource(devConfig, fakeConnection(state)).load('demo-analytics');
  assert.equal(loaded.tasks.length, 4);
  assert.equal(loaded.sourceQuality, undefined);
  assert.equal(state.queries.length, 0);
});
