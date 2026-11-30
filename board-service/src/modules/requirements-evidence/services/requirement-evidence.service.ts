import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { idToString } from '../../../common/utils/id-filter';
import { TaskStore } from '../../tasks/task-store.service';
import { RequirementAcceptanceDto } from '../dtos/requirement-acceptance.dto';
import { RequirementEvidenceLinkDto } from '../dtos/requirement-evidence-link.dto';
import {
  ProjectAccessContext,
  ProjectRole,
} from '../../../common/access/project-access.types';
import { RequirementEvidenceLinkEntity } from '../schemas/requirement-evidence-link.schema';
import { EvidenceRecordService } from './evidence-record.service';
import { ProjectResourceService } from './project-resource.service';

@Injectable()
export class RequirementEvidenceService {
  constructor(
    @InjectModel(RequirementEvidenceLinkEntity.name)
    private readonly linkModel: Model<RequirementEvidenceLinkEntity>,
    private readonly projectResourceService: ProjectResourceService,
    private readonly evidenceRecordService: EvidenceRecordService,
    private readonly store: TaskStore,
  ) {}

  async linkRequirementTaskEvidence(
    projectId: string,
    requirementId: string,
    dto: RequirementEvidenceLinkDto,
    access: ProjectAccessContext,
  ): Promise<{
    id: string;
    projectId: string;
    requirementId: string;
    taskId: string;
    evidenceId: string;
  }> {
    this.evidenceRecordService.assertOwnerOrMember(access);
    try {
      return await this.store.transaction(projectId, async (session) => {
        await this.projectResourceService.assertRequirementInProject(projectId, requirementId, session);
        const task = await this.store.get(projectId, dto.taskId, session);
        const taskId = idToString(task._id);
        const evidence = await this.evidenceRecordService.getEvidence(projectId, dto.evidenceId, session);
        if (evidence.taskId && evidence.taskId !== taskId) {
          throw new BadRequestException('Evidence is already attached to a different task');
        }
        if (evidence.requirementIds.length && !evidence.requirementIds.includes(requirementId)) {
          throw new BadRequestException('Evidence is already attached to a different requirement');
        }
        const [link] = await this.linkModel.create([{
          projectId, requirementId, taskId, evidenceId: evidence.id, createdBy: access.userId,
        }], { session });
        evidence.taskId = taskId;
        if (!evidence.requirementIds.includes(requirementId)) evidence.requirementIds.push(requirementId);
        await evidence.save({ session });
        await this.store.change(projectId, task, {
          action: 'REQUIREMENT_LINKED', actorId: access.userId,
          references: { requirementEvidenceLink: { before: null, after: { id: link.id, requirementId, evidenceId: evidence.id } } },
        }, session);
        return { id: link.id, projectId, requirementId, taskId, evidenceId: evidence.id };
      });
    } catch (error: unknown) {
      if (this.evidenceRecordService.isDuplicateKeyError(error)) {
        throw new ConflictException(
          'This requirement, task, and evidence are already linked',
        );
      }
      throw error;
    }
  }

  async findRequirementLinks(
    projectId: string,
    requirementId: string,
  ): Promise<
    Array<{
      id: string;
      projectId: string;
      requirementId: string;
      taskId: string;
      evidenceId: string;
      createdBy: string;
      createdAt: Date;
    }>
  > {
    await this.projectResourceService.assertRequirementInProject(
      projectId,
      requirementId,
    );
    const links = await this.linkModel
      .find({ projectId, requirementId })
      .sort({ createdAt: -1 })
      .exec();
    return links.map((link) => ({
      id: link.id,
      projectId: link.projectId,
      requirementId: link.requirementId,
      taskId: link.taskId,
      evidenceId: link.evidenceId,
      createdBy: link.createdBy,
      createdAt: link.createdAt,
    }));
  }

  async acceptRequirement(
    projectId: string,
    requirementId: string,
    dto: RequirementAcceptanceDto,
    access: ProjectAccessContext,
  ): Promise<{ requirementId: string; status: 'ACCEPTED'; acceptedAt: Date }> {
    this.evidenceRecordService.assertOwnerOrMember(access);
    if (access.role !== ProjectRole.OWNER) {
      throw new ForbiddenException(
        'Only a project Owner can confirm a requirement',
      );
    }
    await this.projectResourceService.assertRequirementInProject(
      projectId,
      requirementId,
    );
    const acceptedAt = new Date();
    await this.projectResourceService.acceptRequirement(
      projectId,
      requirementId,
      access.userId,
      dto.comment?.trim() || '',
    );
    return { requirementId, status: 'ACCEPTED', acceptedAt };
  }
}
