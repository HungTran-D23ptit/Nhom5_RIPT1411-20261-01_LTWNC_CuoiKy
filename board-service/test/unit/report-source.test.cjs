// API nội bộ cấp dữ liệu snapshot cho Báo cáo (analytics-service gọi bằng x-internal-token).
const assert = require('node:assert/strict');
const test = require('node:test');
const { ReportSourceService } = require('../../dist/modules/report-source/services/report-source.service');

function fakeConnection(data) {
  const calls = [];
  const db = {
    collection: (name) => ({
      find: (filter, options) => {
        calls.push({ name, filter, options });
        return { toArray: async () => data[name] ?? [] };
      },
    }),
  };
  return { calls, connection: { db } };
}

test('report source returns tasks, PENDING/APPROVED results and evidence statuses of the project', async () => {
  const { calls, connection } = fakeConnection({
    tasks: [{ _id: 't1', status: 'DONE', dueDateHistory: [] }],
    task_results: [{ taskId: 't1', status: 'APPROVED' }],
    evidences: [{ taskId: 't1', status: 'APPROVED' }],
  });
  const payload = await new ReportSourceService(connection).load('p1');
  assert.equal(payload.tasks.length, 1);
  assert.equal(payload.results.length, 1);
  assert.equal(payload.evidences.length, 1);
  const [tasks, results, evidences] = calls;
  assert.equal(tasks.name, 'tasks');
  assert.equal(tasks.filter.deletedAt, null);
  assert.equal(tasks.options.projection.dueDateHistory, 1, 'deadline history feeds the effective due date');
  assert.deepEqual(results.filter.status, { $in: ['PENDING', 'APPROVED'] });
  assert.equal(evidences.name, 'evidences');
  assert.ok(!calls.some((c) => c.name === 'time_entries'), 'time tracking is not part of the report');
});

test('report source adds description, checklist and linked project requirements (deleted ones skipped)', async () => {
  const { calls, connection } = fakeConnection({
    tasks: [
      { _id: 't1', status: 'TODO', description: 'Mô tả', checklistItems: [{ title: 'A', completed: true }], requirementIds: ['r1', 'r2'] },
      { _id: 't2', status: 'TODO', requirementId: 'r1' },
      { _id: 't3', status: 'TODO' },
    ],
    requirements: [{ _id: 'r1', code: 'REQ-001', title: 'Đăng nhập' }],
  });
  const payload = await new ReportSourceService(connection).load('p1');
  const reqCall = calls.find((c) => c.name === 'requirements');
  assert.equal(reqCall.filter.deletedAt, null);
  const tasks = calls.find((c) => c.name === 'tasks');
  assert.equal(tasks.options.projection.description, 1);
  assert.equal(tasks.options.projection['checklistItems.title'], 1);
  assert.equal(payload.tasks[0].description, 'Mô tả');
  assert.deepEqual(payload.tasks[0].linkedRequirements, [{ code: 'REQ-001', title: 'Đăng nhập' }]);
  assert.equal(payload.tasks[0].requirementIds, undefined, 'raw requirement IDs are not passed on');
  assert.deepEqual(payload.tasks[1].linkedRequirements, [{ code: 'REQ-001', title: 'Đăng nhập' }]);
  assert.equal(payload.tasks[2].linkedRequirements, undefined);
});

test('report source skips follow-up queries for a project without tasks', async () => {
  const { calls, connection } = fakeConnection({ tasks: [] });
  assert.deepEqual(await new ReportSourceService(connection).load('empty'), { tasks: [], results: [], evidences: [] });
  assert.equal(calls.length, 1);
});
