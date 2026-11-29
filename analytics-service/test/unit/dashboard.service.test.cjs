const assert = require('node:assert/strict');
const { test } = require('node:test');
const { DashboardService } = require('../../dist/modules/dashboard/services/dashboard.service');

test('dashboard counts each task once while tracking the two kinds of lateness', async (t) => {
  const now = new Date('2026-11-30T12:00:00Z');
  t.mock.timers.enable({ apis: ['Date'], now });
  const deadline = new Date('2026-11-29T12:00:00Z');
  const dueNow = new Date();
  const tasks = [
    { _id: 'overdue', status: 'REVIEW', dueDate: deadline, assigneeIds: ['a', 'a', 'b'], assigneeId: 'a' },
    { _id: 'late', status: 'COMPLETED', dueDate: deadline, completedAt: dueNow, assigneeId: 'a' },
    { _id: 'on-time', status: 'DONE', dueDate: deadline, completedAt: deadline, assigneeId: 'b' },
    { _id: 'due-now', status: 'IN_PROGRESS', dueDate: dueNow },
    { _id: 'no-deadline' },
    { _id: 'no-completion-date', status: 'DONE', dueDate: deadline },
  ];
  const service = new DashboardService({
    db: {
      collection(name) {
        assert.equal(name, 'tasks');
        return {
          aggregate(pipeline) {
            assert.deepEqual(pipeline[0], {
              $match: { projectId: { $in: ['project-a'] }, deletedAt: null },
            });
            return tasks;
          },
        };
      },
    },
  });

  const stats = await service.getDashboard('project-a');

  assert.equal(stats.generatedAt, now.toISOString());
  assert.equal(stats.totalTasks, 6);
  assert.deepEqual(stats.tasksByStatus, { todo: 1, inProgress: 1, review: 1, done: 3 });
  assert.equal(stats.completionRate, 50);
  assert.equal(stats.overdueTasks.count, 1);
  assert.equal(stats.overdueTasks.tasks[0].taskId, 'overdue');
  assert.equal(stats.overdueTasks.tasks[0].daysOverdue, 1);
  assert.equal(stats.completedLateTasks.count, 1);
  assert.equal(stats.completedLateTasks.tasks[0].taskId, 'late');
  assert.equal(stats.completedLateTasks.tasks[0].daysLate, 1);
  assert.deepEqual(stats.tasksByMember, [
    { userId: 'a', total: 2, done: 1, overdue: 1, completedLate: 1 },
    { userId: 'b', total: 2, done: 1, overdue: 1, completedLate: 0 },
  ]);
});
