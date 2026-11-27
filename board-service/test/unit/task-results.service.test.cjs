const assert = require('node:assert/strict');
const test = require('node:test');
const {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} = require('@nestjs/common');
const {
  ProjectRole,
} = require('../../dist/common/access/project-access.types');
const {
  TaskResultDecision,
  TaskResultStatus,
} = require('../../dist/modules/task-results/schemas/task-result.schema');
const {
  assertApprovalAllowed,
  assertReviewAllowed,
  assertSubmissionAllowed,
} = require('../../dist/modules/task-results/services/task-result.rules');
const {
  TaskResultReviewService,
} = require('../../dist/modules/task-results/services/task-result-review.service');

const member = {
  userId: 'member-1',
  userName: 'Member',
  role: ProjectRole.MEMBER,
  authorization: 'Bearer test',
};
const owner = { ...member, userId: 'owner-1', role: ProjectRole.OWNER };

function submissionInput(overrides = {}) {
  return {
    task: {
      id: 'task-1',
      title: 'Login API',
      status: 'IN_PROGRESS',
      assigneeIds: ['member-1'],
      dependsOnTaskIds: [],
    },
    access: member,
    hasPendingSubmission: false,
    dependencies: [],
    policyMode: 'OPTIONAL',
    requestedEvidenceIds: [],
    evidence: [],
    ...overrides,
  };
}

test('a member who is not assigned cannot submit the task result', () => {
  assert.throws(
    () =>
      assertSubmissionAllowed(
        submissionInput({ access: { ...member, userId: 'member-2' } }),
      ),
    ForbiddenException,
  );
});

test('a second result cannot be submitted while one is pending', () => {
  assert.throws(
    () => assertSubmissionAllowed(submissionInput({ hasPendingSubmission: true })),
    ConflictException,
  );
});

test('all prerequisite tasks must be done before submitting', () => {
  assert.throws(
    () =>
      assertSubmissionAllowed(
        submissionInput({
          dependencies: [
            { taskId: 'task-0', status: 'DONE' },
            { taskId: 'task-2', status: 'IN_PROGRESS' },
          ],
        }),
      ),
    (error) =>
      error instanceof ConflictException && /task-2/.test(error.message),
  );
});

test('the before-approval policy requires attached evidence', () => {
  assert.throws(
    () => assertSubmissionAllowed(submissionInput({ policyMode: 'BEFORE_APPROVAL' })),
    BadRequestException,
  );
  assert.doesNotThrow(() =>
    assertSubmissionAllowed(
      submissionInput({
        policyMode: 'BEFORE_APPROVAL',
        requestedEvidenceIds: ['evidence-1'],
        evidence: [{ id: 'evidence-1', taskId: 'task-1', status: 'SUBMITTED' }],
      }),
    ),
  );
});

test('evidence from another task or withdrawn evidence is rejected', () => {
  assert.throws(
    () =>
      assertSubmissionAllowed(
        submissionInput({
          requestedEvidenceIds: ['evidence-1'],
          evidence: [{ id: 'evidence-1', taskId: 'task-9', status: 'SUBMITTED' }],
        }),
      ),
    BadRequestException,
  );
  assert.throws(
    () =>
      assertSubmissionAllowed(
        submissionInput({
          requestedEvidenceIds: ['evidence-1'],
          evidence: [{ id: 'evidence-1', taskId: 'task-1', status: 'WITHDRAWN' }],
        }),
      ),
    ConflictException,
  );
});

test('owners cannot review their own result and must give a reason for changes', () => {
  const review = {
    status: TaskResultStatus.PENDING,
    submittedBy: 'owner-1',
    access: owner,
    decision: TaskResultDecision.APPROVED,
    reason: null,
  };
  assert.throws(() => assertReviewAllowed(review), ForbiddenException);
  assert.throws(
    () =>
      assertReviewAllowed({
        ...review,
        submittedBy: 'member-1',
        decision: TaskResultDecision.CHANGES_REQUESTED,
      }),
    BadRequestException,
  );
  assert.throws(
    () =>
      assertReviewAllowed({
        ...review,
        submittedBy: 'member-1',
        status: TaskResultStatus.APPROVED,
      }),
    ConflictException,
  );
});

test('approval under the before-approval policy needs every evidence approved', () => {
  assert.throws(
    () =>
      assertApprovalAllowed({
        policyMode: 'BEFORE_APPROVAL',
        dependencies: [],
        evidenceStatuses: ['APPROVED', 'SUBMITTED'],
      }),
    ConflictException,
  );
  assert.doesNotThrow(() =>
    assertApprovalAllowed({
      policyMode: 'SUPPLEMENT_AFTER_APPROVAL',
      dependencies: [],
      evidenceStatuses: [],
    }),
  );
});

test('a failed task status update reverts the review back to pending', async () => {
  const result = {
    _id: 'result-1',
    id: 'result-1',
    status: TaskResultStatus.PENDING,
    submittedBy: 'member-1',
    evidencePolicy: 'OPTIONAL',
    evidence: [],
  };
  const updates = [];
  const resultModel = {
    findOneAndUpdate: () => ({
      exec: async () => ({ ...result, status: TaskResultStatus.APPROVED }),
    }),
    updateOne: (filter, update) => {
      updates.push(update);
      return { exec: async () => ({}) };
    },
  };
  const recordService = {
    getResult: async () => result,
    toResponse: (value) => value,
  };
  const taskReferenceService = {
    getTask: async () => ({ id: 'task-1', status: 'REVIEW', dependsOnTaskIds: [] }),
    getDependencyStates: async () => [],
    setStatus: async () => {
      throw new NotFoundException('Task was not found in this project');
    },
  };
  const evidenceRecordService = { findByIds: async () => [] };
  const service = new TaskResultReviewService(
    resultModel,
    recordService,
    taskReferenceService,
    evidenceRecordService,
  );

  await assert.rejects(
    service.review(
      'project-1',
      'task-1',
      'result-1',
      { decision: TaskResultDecision.APPROVED },
      owner,
    ),
    NotFoundException,
  );
  assert.deepEqual(updates, [
    { $set: { status: TaskResultStatus.PENDING, review: null } },
  ]);
});
