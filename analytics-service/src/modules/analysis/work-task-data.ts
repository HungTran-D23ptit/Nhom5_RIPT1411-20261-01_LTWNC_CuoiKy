import { PipelineStage, Types } from 'mongoose';

type WorkId = string | Types.ObjectId;

export interface WorkTaskResult {
  createdAt?: Date;
  submittedBy?: WorkId;
  dueDateAtSubmission?: Date | null;
  review?: { reviewedAt?: Date };
}

export interface WorkTask {
  _id: WorkId;
  status?: string;
  title?: string;
  description?: string;
  priority?: string;
  dueDate?: Date | null;
  createdAt?: Date | null;
  completedAt?: Date | null;
  approvedAt?: Date | null;
  assigneeId?: WorkId | null;
  assigneeIds?: WorkId[];
  completedByUserId?: WorkId | null;
  cancelled?: boolean;
  requirementId?: WorkId | null;
  requirementIds?: WorkId[];
  completedResult?: WorkTaskResult;
  pendingResult?: WorkTaskResult;
}

export function workIds(id: string): WorkId[] {
  return Types.ObjectId.isValid(id) ? [id, new Types.ObjectId(id)] : [id];
}

export function workAssignees(task: WorkTask): string[] {
  const ids = [
    task.assigneeId,
    ...(Array.isArray(task.assigneeIds) ? task.assigneeIds : []),
  ];
  return [...new Set(ids.filter(Boolean).map(String))];
}

export function completionUser(task: WorkTask): string | null {
  const id = task.completedByUserId || task.completedResult?.submittedBy;
  return id ? String(id) : null;
}

export function taskResultLookup(
  kind: 'APPROVED' | 'PENDING',
): PipelineStage[] {
  const completed = kind === 'APPROVED';
  const output = completed ? 'completedResult' : 'pendingResult';
  const taskStatuses = completed
    ? ['DONE', 'COMPLETED']
    : ['REVIEW', 'IN_REVIEW'];
  return [
    {
      $lookup: {
        from: 'task_results',
        let: {
          taskId: { $toString: '$_id' },
          project: { $toString: '$projectId' },
          eligible: {
            $in: [{ $toUpper: { $ifNull: ['$status', ''] } }, taskStatuses],
          },
          approval: { $ifNull: ['$approvedAt', '$completedAt', null] },
        },
        pipeline: [
          {
            $match: {
              status: kind,
              $expr: {
                $and: [
                  '$$eligible',
                  { $eq: ['$taskId', '$$taskId'] },
                  { $eq: [{ $toString: '$projectId' }, '$$project'] },
                  ...(completed
                    ? [
                        {
                          $or: [
                            { $eq: ['$$approval', null] },
                            { $eq: ['$review.reviewedAt', '$$approval'] },
                          ],
                        },
                      ]
                    : []),
                ],
              },
            },
          },
          { $sort: { attempt: -1, _id: -1 } },
          { $limit: 1 },
          {
            $project: {
              _id: 0,
              submittedBy: 1,
              createdAt: 1,
              dueDateAtSubmission: 1,
              'review.reviewedAt': 1,
            },
          },
        ],
        as: output,
      },
    },
    { $set: { [output]: { $first: `$${output}` } } },
  ];
}
