import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ProjectAccessContext } from '../../../common/access/project-access.types';
import { WorkspaceClient } from '../../../common/clients/workspace.client';
import { EvidenceLinkSubmitDto } from '../dtos/evidence-link-submit.dto';
import { EvidenceSubmitDto } from '../dtos/evidence-submit.dto';
import { EvidenceUpdateDto } from '../dtos/evidence-update.dto';
import {
  EvidenceEntity,
  EvidenceStatus,
  EvidenceType,
} from '../schemas/evidence.schema';
import { RequirementEvidenceLinkEntity } from '../schemas/requirement-evidence-link.schema';
import { EvidenceRecordService, EvidenceResponse } from './evidence-record.service';
import {
  EvidenceStorageService,
  StoredEvidenceFile,
} from './evidence-storage.service';
import { ProjectResourceService } from './project-resource.service';

export interface DocumentEvidenceSource extends StoredEvidenceFile {
  documentId: string;
  documentVersion: number;
}

interface EvidenceSource {
  type: EvidenceType;
  file?: Express.Multer.File;
  url?: string;
  document?: DocumentEvidenceSource;
}

@Injectable()
export class EvidenceSubmissionService {
  constructor(
    @InjectModel(EvidenceEntity.name)
    private readonly evidenceModel: Model<EvidenceEntity>,
    @InjectModel(RequirementEvidenceLinkEntity.name)
    private readonly linkModel: Model<RequirementEvidenceLinkEntity>,
    private readonly workspaceClient: WorkspaceClient,
    private readonly projectResourceService: ProjectResourceService,
    private readonly storageService: EvidenceStorageService,
    private readonly evidenceRecordService: EvidenceRecordService,
  ) {}

  async submitFile(
    projectId: string,
    dto: EvidenceSubmitDto,
    file: Express.Multer.File,
    access: ProjectAccessContext,
  ): Promise<EvidenceResponse> {
    this.evidenceRecordService.assertOwnerOrMember(access);
    if (!file) {
      throw new BadRequestException('A file is required');
    }
    return this.createEvidence(projectId, dto, access, {
      type: EvidenceType.FILE,
      file,
    });
  }

  async submitLink(
    projectId: string,
    dto: EvidenceLinkSubmitDto,
    access: ProjectAccessContext,
  ): Promise<EvidenceResponse> {
    this.evidenceRecordService.assertOwnerOrMember(access);
    return this.createEvidence(projectId, dto, access, {
      type: EvidenceType.LINK,
      url: dto.url,
    });
  }

  async submitDocument(
    projectId: string,
    dto: EvidenceSubmitDto,
    document: DocumentEvidenceSource,
    access: ProjectAccessContext,
  ): Promise<EvidenceResponse> {
    this.evidenceRecordService.assertOwnerOrMember(access);
    return this.createEvidence(projectId, dto, access, {
      type: EvidenceType.FILE,
      document,
    });
  }

  async replace(
    projectId: string,
    evidenceId: string,
    dto: EvidenceUpdateDto,
    file: Express.Multer.File | undefined,
    access: ProjectAccessContext,
  ): Promise<EvidenceResponse> {
    this.evidenceRecordService.assertOwnerOrMember(access);
    if (file && dto.url) {
      throw new BadRequestException(
        'Provide either a file or a link, not both',
      );
    }
    if (!file && !dto.url) {
      throw new BadRequestException(
        'A replacement file or link is required',
      );
    }

    const original = await this.evidenceRecordService.getEvidence(
      projectId,
      evidenceId,
    );
    this.evidenceRecordService.assertCreator(original, access);
    if (original.status !== EvidenceStatus.APPROVED) {
      throw new ConflictException(
        'Only approved evidence can be replaced',
      );
    }
    await this.assertSubmissionPolicy(projectId, original.taskId, access);

    for (const requirementId of original.requirementIds) {
      await this.projectResourceService.assertRequirementInProject(
        projectId,
        requirementId,
      );
    }

    const savedFile = file ? await this.storageService.save(file) : undefined;
    const replacement = new this.evidenceModel({
      projectId,
      taskId: original.taskId,
      requirementIds: original.requirementIds,
      title: dto.title?.trim() || original.title,
      description: dto.description ?? original.description,
      type: savedFile ? EvidenceType.FILE : EvidenceType.LINK,
      url: savedFile ? null : dto.url,
      storageKey: savedFile?.storageKey ?? null,
      originalName: savedFile?.originalName ?? null,
      mimeType: savedFile?.mimeType ?? null,
      sizeBytes: savedFile?.sizeBytes ?? null,
      createdBy: access.userId,
      status: EvidenceStatus.SUBMITTED,
      replacementOf: original.id,
      version: 1,
      history: [],
    });

    try {
      await replacement.save();
      await this.createLinks(
        projectId,
        original.requirementIds,
        original.taskId,
        replacement.id,
        access.userId,
      );
      original.status = EvidenceStatus.REPLACED;
      original.replacedBy = replacement.id;
      await original.save();
    } catch (error: unknown) {
      await this.linkModel.deleteMany({ evidenceId: replacement.id }).exec();
      await this.evidenceModel.deleteOne({ _id: replacement.id }).exec();
      if (savedFile) {
        await this.storageService.remove(savedFile.storageKey);
      }
      throw error;
    }

    return this.evidenceRecordService.toResponse(replacement);
  }

  private async createEvidence(
    projectId: string,
    dto: EvidenceSubmitDto,
    access: ProjectAccessContext,
    source: EvidenceSource,
  ): Promise<EvidenceResponse> {
    await this.assertSubmissionPolicy(projectId, dto.taskId, access);
    const requirementIds = dto.requirementIds ?? [];
    if (dto.taskId) {
      await this.projectResourceService.getTaskInProject(
        projectId,
        dto.taskId,
      );
    }
    await Promise.all(
      requirementIds.map((requirementId) =>
        this.projectResourceService.assertRequirementInProject(
          projectId,
          requirementId,
        ),
      ),
    );

    const savedFile = source.file
      ? await this.storageService.save(source.file)
      : undefined;
    const storedFile = savedFile ?? source.document;
    const evidence = new this.evidenceModel({
      projectId,
      taskId: dto.taskId ?? null,
      requirementIds,
      title: dto.title.trim(),
      description: dto.description ?? '',
      type: source.type,
      url: source.url ?? null,
      storageKey: storedFile?.storageKey ?? null,
      originalName: storedFile?.originalName ?? null,
      mimeType: storedFile?.mimeType ?? null,
      sizeBytes: storedFile?.sizeBytes ?? null,
      documentId: source.document?.documentId ?? null,
      documentVersion: source.document?.documentVersion ?? null,
      createdBy: access.userId,
      status: EvidenceStatus.SUBMITTED,
      version: 1,
      history: [],
    });

    try {
      await evidence.save();
      if (dto.taskId) {
        await this.createLinks(
          projectId,
          requirementIds,
          dto.taskId,
          evidence.id,
          access.userId,
        );
      }
    } catch (error: unknown) {
      await this.linkModel.deleteMany({ evidenceId: evidence.id }).exec();
      await this.evidenceModel.deleteOne({ _id: evidence.id }).exec();
      if (savedFile) {
        await this.storageService.remove(savedFile.storageKey);
      }
      if (this.evidenceRecordService.isDuplicateKeyError(error)) {
        throw new ConflictException(
          'This requirement, task, and evidence are already linked',
        );
      }
      throw error;
    }
    return this.evidenceRecordService.toResponse(evidence);
  }

  private async createLinks(
    projectId: string,
    requirementIds: string[],
    taskId: string | null,
    evidenceId: string,
    createdBy: string,
  ): Promise<void> {
    if (!taskId || requirementIds.length === 0) {
      return;
    }
    await this.linkModel.insertMany(
      requirementIds.map((requirementId) => ({
        projectId,
        requirementId,
        taskId,
        evidenceId,
        createdBy,
      })),
      { ordered: true },
    );
  }

  private async assertSubmissionPolicy(
    projectId: string,
    taskId: string | null | undefined,
    access: ProjectAccessContext,
  ): Promise<void> {
    const policy = await this.workspaceClient.getEvidencePolicy(
      projectId,
      access.authorization,
    );
    if (!taskId) {
      return;
    }

    const task = await this.projectResourceService.getTaskInProject(
      projectId,
      taskId,
    );
    const isComplete =
      task.status?.toUpperCase() === 'DONE' ||
      task.status?.toUpperCase() === 'COMPLETED';
    if (!isComplete) {
      return;
    }

    if (policy.mode === 'BEFORE_APPROVAL') {
      throw new ConflictException(
        'Evidence must be submitted before task approval',
      );
    }

    if (policy.mode === 'SUPPLEMENT_AFTER_APPROVAL') {
      const approvedAt = task.approvedAt ?? task.completedAt;
      if (!approvedAt) {
        throw new ServiceUnavailableException(
          'Completed task is missing its approval timestamp',
        );
      }
      const deadline =
        approvedAt.getTime() +
        (policy.supplementDeadlineHours ?? 0) * 60 * 60 * 1000;
      if (Date.now() > deadline) {
        throw new GoneException(
          'The supplementary evidence deadline has passed',
        );
      }
    }
  }
}
