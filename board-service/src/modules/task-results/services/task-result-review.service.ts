import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ProjectAccessContext } from '../../../common/access/project-access.types';
import { idToString } from '../../../common/utils/id-filter';
import { EvidenceRecordService } from '../../requirements-evidence/services/evidence-record.service';
import { taskStatus } from '../../tasks/task.model';
import { TaskStore } from '../../tasks/task-store.service';
import { TaskResultReviewDto } from '../dtos/task-result-review.dto';
import {
  TaskResultDecision,
  TaskResultEntity,
  TaskResultStatus,
} from '../schemas/task-result.schema';
import {
  TaskResultRecordService,
  TaskResultResponse,
} from './task-result-record.service';
import {
  assertApprovalAllowed,
  assertReviewAllowed,
} from './task-result.rules';

export const TASK_STATUS_DONE = 'DONE';
export const TASK_STATUS_CHANGES_REQUESTED = 'IN_PROGRESS';

@Injectable()
export class TaskResultReviewService {
  constructor(
    @InjectModel(TaskResultEntity.name)
    private readonly resultModel: Model<TaskResultEntity>,
    private readonly recordService: TaskResultRecordService,
    private readonly store: TaskStore,
    private readonly evidenceRecords: EvidenceRecordService,
  ) {}

  async review(
    projectId: string,
    taskId: string,
    resultId: string,
    dto: TaskResultReviewDto,
    access: ProjectAccessContext,
  ): Promise<TaskResultResponse> {
    const reason = dto.reason?.trim() || null;
    const approved = dto.decision === TaskResultDecision.APPROVED;
    return this.store.transaction(projectId, async (session) => {
      const task = await this.store.get(projectId, taskId, session);
      const project = idToString(task.projectId);
      const result = await this.recordService.getResult(
        project,
        idToString(task._id),
        resultId,
        session,
      );
      assertReviewAllowed({
        status: result.status,
        submittedBy: result.submittedBy,
        access,
        decision: dto.decision,
        reason,
      });
      if (!['REVIEW', 'IN_REVIEW'].includes(taskStatus(task.status))) {
        throw new ConflictException('This task is no longer in review');
      }
      if (approved) {
        const evidenceIds = result.evidence.map(
          (snapshot) => snapshot.evidenceId,
        );
        const blockedByTaskIds = await this.store.blockedBy(
          projectId,
          task,
          session,
        );
        const evidence = await this.evidenceRecords.findByIds(
          project,
          evidenceIds,
          session,
        );
        const statuses = new Map(
          evidence.map((item) => [item.id, item.status]),
        );
        assertApprovalAllowed({
          policyMode: result.evidencePolicy,
          blockedByTaskIds,
          evidenceStatuses: evidenceIds.map(
            (id) => statuses.get(id) ?? 'MISSING',
          ),
        });
      }

      const reviewedAt = new Date();
      const status = approved
        ? TaskResultStatus.APPROVED
        : TaskResultStatus.CHANGES_REQUESTED;
      const reviewed = await this.resultModel
        .findOneAndUpdate(
          { _id: result._id, status: TaskResultStatus.PENDING },
          {
            $set: {
              status,
              review: {
                decision: dto.decision,
                reason,
                reviewedBy: access.userId,
                reviewedAt,
              },
            },
          },
          { new: true, session },
        )
        .exec();
      if (!reviewed)
        throw new ConflictException('This result has already been reviewed');

      await this.store.change(
        projectId,
        task,
        {
          action: approved ? 'RESULT_APPROVED' : 'RESULT_CHANGES_REQUESTED',
          actorId: access.userId,
          occurredAt: reviewedAt,
          reason,
          fields: approved
            ? {
                status: TASK_STATUS_DONE,
                completedAt: reviewedAt,
                approvedAt: reviewedAt,
                approvedBy: access.userId,
                completedByUserId: result.submittedBy,
              }
            : { status: TASK_STATUS_CHANGES_REQUESTED },
          references: {
            resultId: { before: null, after: reviewed.id },
            resultStatus: { before: TaskResultStatus.PENDING, after: status },
          },
        },
        session,
      );
      return this.recordService.toResponse(reviewed);
    });
  }
}
