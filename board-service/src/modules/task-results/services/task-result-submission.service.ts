import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ProjectAccessContext } from '../../../common/access/project-access.types';
import { WorkspaceClient } from '../../../common/clients/workspace.client';
import { EvidenceRecordService } from '../../requirements-evidence/services/evidence-record.service';
import { TaskResultSubmitDto } from '../dtos/task-result-submit.dto';
import {
  TaskResultDocument,
  TaskResultEntity,
} from '../schemas/task-result.schema';
import { TaskReferenceService } from './task-reference.service';
import {
  TaskResultRecordService,
  TaskResultResponse,
} from './task-result-record.service';
import { assertSubmissionAllowed } from './task-result.rules';

export const TASK_STATUS_IN_REVIEW = 'REVIEW';

@Injectable()
export class TaskResultSubmissionService {
  constructor(
    @InjectModel(TaskResultEntity.name)
    private readonly resultModel: Model<TaskResultEntity>,
    private readonly recordService: TaskResultRecordService,
    private readonly taskReferenceService: TaskReferenceService,
    private readonly evidenceRecordService: EvidenceRecordService,
    private readonly workspaceClient: WorkspaceClient,
  ) {}

  async submit(
    projectId: string,
    taskId: string,
    dto: TaskResultSubmitDto,
    access: ProjectAccessContext,
  ): Promise<TaskResultResponse> {
    const task = await this.taskReferenceService.getTask(projectId, taskId);
    const evidenceIds = dto.evidenceIds ?? [];
    const [policy, hasPendingSubmission, dependencies, evidence] =
      await Promise.all([
        this.workspaceClient.getEvidencePolicy(projectId, access.authorization),
        this.recordService.hasPending(projectId, taskId),
        this.taskReferenceService.getDependencyStates(
          projectId,
          task.dependsOnTaskIds,
        ),
        this.evidenceRecordService.findByIds(projectId, evidenceIds),
      ]);

    assertSubmissionAllowed({
      task,
      access,
      hasPendingSubmission,
      dependencies,
      policyMode: policy.mode,
      requestedEvidenceIds: evidenceIds,
      evidence: evidence.map((item) => ({
        id: item.id,
        taskId: item.taskId,
        status: item.status,
      })),
    });

    const result = await this.createResult({
      projectId,
      taskId,
      attempt: await this.recordService.nextAttempt(projectId, taskId),
      summary: dto.summary.trim(),
      links: dto.links ?? [],
      evidence: evidence.map((item) => ({
        evidenceId: item.id,
        title: item.title,
        type: item.type,
        status: item.status,
        version: item.version,
        documentId: item.documentId ?? null,
      })),
      evidencePolicy: policy.mode,
      submittedBy: access.userId,
    });

    try {
      await this.taskReferenceService.setStatus(
        projectId,
        taskId,
        TASK_STATUS_IN_REVIEW,
      );
    } catch (error: unknown) {
      await this.resultModel.deleteOne({ _id: result._id }).exec();
      throw error;
    }

    return this.recordService.toResponse(result);
  }

  private async createResult(
    values: Omit<TaskResultEntity, 'status' | 'review' | 'createdAt' | 'updatedAt'>,
  ): Promise<TaskResultDocument> {
    try {
      return await this.resultModel.create(values);
    } catch (error: unknown) {
      if (this.evidenceRecordService.isDuplicateKeyError(error)) {
        throw new ConflictException(
          'This task already has a result waiting for review',
        );
      }
      throw error;
    }
  }
}
