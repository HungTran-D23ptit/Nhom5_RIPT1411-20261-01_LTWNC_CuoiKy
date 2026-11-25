import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { MongooseModule } from '@nestjs/mongoose';
import { RequirementsEvidenceController } from './controllers/requirements-evidence.controller';
import { WorkspaceClient } from './clients/workspace.client';
import { ProjectMembershipGuard } from './guards/project-membership.guard';
import {
  EvidenceEntity,
  EvidenceSchema,
} from './schemas/evidence.schema';
import {
  RequirementEvidenceLinkEntity,
  RequirementEvidenceLinkSchema,
} from './schemas/requirement-evidence-link.schema';
import { EvidenceLifecycleService } from './services/evidence-lifecycle.service';
import { EvidenceQueryService } from './services/evidence-query.service';
import { EvidenceRecordService } from './services/evidence-record.service';
import { EvidenceSubmissionService } from './services/evidence-submission.service';
import { EvidenceStorageService } from './services/evidence-storage.service';
import { ProjectResourceService } from './services/project-resource.service';
import { RequirementEvidenceService } from './services/requirement-evidence.service';

@Module({
  imports: [
    HttpModule.register({ timeout: 3000, maxRedirects: 0 }),
    MongooseModule.forFeature([
      { name: EvidenceEntity.name, schema: EvidenceSchema },
      {
        name: RequirementEvidenceLinkEntity.name,
        schema: RequirementEvidenceLinkSchema,
      },
    ]),
  ],
  controllers: [RequirementsEvidenceController],
  providers: [
    WorkspaceClient,
    ProjectMembershipGuard,
    ProjectResourceService,
    EvidenceStorageService,
    EvidenceRecordService,
    EvidenceQueryService,
    EvidenceSubmissionService,
    EvidenceLifecycleService,
    RequirementEvidenceService,
  ],
})
export class RequirementsEvidenceModule {}
