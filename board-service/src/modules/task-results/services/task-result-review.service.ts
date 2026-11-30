import { ConflictException, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ProjectAccessContext } from '../../../common/access/project-access.types';
import { EvidenceRecordService } from '../../requirements-evidence/services/evidence-record.service';
import { TaskResultReviewDto } from '../dtos/task-result-review.dto';
import {
  TaskResultDecision,
  TaskResultDocument,
  TaskResultEntity,
  TaskResultStatus,
} from '../schemas/task-result.schema';
import { TaskUnblockNotifier } from '../../work-shared/task-unblock.notifier';
import { TaskReferenceService } from './task-reference.service';
import {
  TaskResultRecordService,
  TaskResultResponse,
} from './task-result-record.service';
import { assertApprovalAllowed, assertReviewAllowed } from './task-result.rules';

export const TASK_STATUS_DONE = 'DONE';
export const TASK_STATUS_CHANGES_REQUESTED = 'IN_PROGRESS';

@Injectable()
export class TaskResultReviewService {
  constructor(
    @InjectModel(TaskResultEntity.name)
    private readonly resultModel: Model<TaskResultEntity>,
    private readonly recordService: TaskResultRecordService,
    private readonly taskReferenceService: TaskReferenceService,
    private readonly evidenceRecordService: EvidenceRecordService,
    @Optional() private readonly unblockNotifier?: TaskUnblockNotifier,
  ) {}

  async review(
    projectId: string,
    taskId: string,
    resultId: string,
    dto: TaskResultReviewDto,
    access: ProjectAccessContext,
  ): Promise<TaskResultResponse> {
    const result = await this.recordService.getResult(
      projectId,
      taskId,
      resultId,
    );
    const reason = dto.reason?.trim() || null;
    assertReviewAllowed({
      status: result.status,
      submittedBy: result.submittedBy,
      access,
      decision: dto.decision,
      reason,
    });

    if (dto.decision === TaskResultDecision.APPROVED) {
      await this.assertCanApprove(projectId, taskId, result);
    }

    const reviewedAt = new Date();
    const reviewed = await this.resultModel
      .findOneAndUpdate(
        { _id: result._id, status: TaskResultStatus.PENDING },
        {
          $set: {
            status:
              dto.decision === TaskResultDecision.APPROVED
                ? TaskResultStatus.APPROVED
                : TaskResultStatus.CHANGES_REQUESTED,
            review: {
              decision: dto.decision,
              reason,
              reviewedBy: access.userId,
              reviewedAt,
            },
          },
        },
        { new: true },
      )
      .exec();
    if (!reviewed) {
      throw new ConflictException('This result has already been reviewed');
    }

    try {
      if (dto.decision === TaskResultDecision.APPROVED) {
        await this.taskReferenceService.setStatus(
          projectId,
          taskId,
          TASK_STATUS_DONE,
          {
            completedAt: reviewedAt,
            approvedAt: reviewedAt,
            approvedBy: access.userId,
          },
        );
      } else {
        await this.taskReferenceService.setStatus(
          projectId,
          taskId,
          TASK_STATUS_CHANGES_REQUESTED,
        );
      }
    } catch (error: unknown) {
      await this.resultModel
        .updateOne(
          { _id: result._id },
          { $set: { status: TaskResultStatus.PENDING, review: null } },
        )
        .exec();
      throw error;
    }

    if (dto.decision === TaskResultDecision.APPROVED) {
      // Mục 42: báo người phụ trách các task vừa được gỡ chặn (không làm hỏng thao tác duyệt nếu lỗi).
      await this.unblockNotifier?.notifyUnblocked(projectId, taskId, access);
    }

    return this.recordService.toResponse(reviewed);
  }

  private async assertCanApprove(
    projectId: string,
    taskId: string,
    result: TaskResultDocument,
  ): Promise<void> {
    const task = await this.taskReferenceService.getTask(projectId, taskId);
    const [dependencies, evidence] = await Promise.all([
      this.taskReferenceService.getDependencyStates(
        projectId,
        task.dependsOnTaskIds,
      ),
      this.evidenceRecordService.findByIds(
        projectId,
        result.evidence.map((snapshot) => snapshot.evidenceId),
      ),
    ]);
    assertApprovalAllowed({
      policyMode: result.evidencePolicy,
      dependencies,
      evidenceStatuses: evidence.map((item) => item.status),
    });
  }
}
