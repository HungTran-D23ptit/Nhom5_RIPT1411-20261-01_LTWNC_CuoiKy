import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ProjectAccess } from '../decorators/project-access.decorator';
import { ProjectRoles } from '../decorators/project-roles.decorator';
import { ProjectMembershipGuard } from '../guards/project-membership.guard';
import { ProjectAccessContext, ProjectRole } from '../project-access.types';
import { EvidenceLinkSubmitDto } from '../dtos/evidence-link-submit.dto';
import { EvidenceQueryDto } from '../dtos/evidence-query.dto';
import { EvidenceReviewDto } from '../dtos/evidence-review.dto';
import { EvidenceSubmitDto } from '../dtos/evidence-submit.dto';
import { EvidenceUpdateDto } from '../dtos/evidence-update.dto';
import { RequirementAcceptanceDto } from '../dtos/requirement-acceptance.dto';
import { RequirementEvidenceLinkDto } from '../dtos/requirement-evidence-link.dto';
import { EvidenceLifecycleService } from '../services/evidence-lifecycle.service';
import { EvidenceQueryService } from '../services/evidence-query.service';
import { EvidenceSubmissionService } from '../services/evidence-submission.service';
import { RequirementEvidenceService } from '../services/requirement-evidence.service';

const MAX_EVIDENCE_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_EVIDENCE_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const evidenceFileInterceptor = () =>
  FileInterceptor('file', {
    limits: { fileSize: MAX_EVIDENCE_FILE_SIZE },
    fileFilter: (_request, file, callback) => {
      if (!ALLOWED_EVIDENCE_MIME_TYPES.has(file.mimetype)) {
        callback(
          new BadRequestException('Unsupported evidence file type'),
          false,
        );
        return;
      }
      callback(null, true);
    },
  });

@ApiTags('Work - Requirements and Evidence')
@ApiBearerAuth()
@UseGuards(ProjectMembershipGuard)
@Controller('work/projects/:projectId')
export class RequirementsEvidenceController {
  constructor(
    private readonly evidenceQueryService: EvidenceQueryService,
    private readonly evidenceSubmissionService: EvidenceSubmissionService,
    private readonly evidenceLifecycleService: EvidenceLifecycleService,
    private readonly requirementEvidenceService: RequirementEvidenceService,
  ) {}

  @Post('requirements/:requirementId/evidence-links')
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MEMBER)
  @ApiOperation({
    summary: 'Link a project requirement, task, and evidence',
  })
  @ApiBody({ type: RequirementEvidenceLinkDto })
  linkRequirementTaskEvidence(
    @Param('projectId') projectId: string,
    @Param('requirementId') requirementId: string,
    @Body() dto: RequirementEvidenceLinkDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.requirementEvidenceService.linkRequirementTaskEvidence(
      projectId,
      requirementId,
      dto,
      access,
    );
  }

  @Get('requirements/:requirementId/evidence-links')
  @ApiOperation({ summary: 'List evidence links for a requirement' })
  findRequirementLinks(
    @Param('projectId') projectId: string,
    @Param('requirementId') requirementId: string,
  ) {
    return this.requirementEvidenceService.findRequirementLinks(
      projectId,
      requirementId,
    );
  }

  @Post('requirements/:requirementId/acceptance')
  @ProjectRoles(ProjectRole.OWNER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Confirm that a requirement has been met',
    description:
      'This explicit Owner action does not change the linked task status.',
  })
  acceptRequirement(
    @Param('projectId') projectId: string,
    @Param('requirementId') requirementId: string,
    @Body() dto: RequirementAcceptanceDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.requirementEvidenceService.acceptRequirement(
      projectId,
      requirementId,
      dto,
      access,
    );
  }

  @Get('evidence')
  @ApiOperation({
    summary: 'List and filter project evidence',
    description:
      'All filters are combined; results are paginated newest-first.',
  })
  findMany(
    @Param('projectId') projectId: string,
    @Query() query: EvidenceQueryDto,
  ) {
    return this.evidenceQueryService.findMany(projectId, query);
  }

  @Post('evidence')
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MEMBER)
  @UseInterceptors(evidenceFileInterceptor())
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'file'],
      properties: {
        title: { type: 'string', maxLength: 160 },
        description: { type: 'string', maxLength: 4000 },
        taskId: { type: 'string' },
        requirementIds: {
          type: 'string',
          description: 'Comma-separated requirement IDs',
        },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({
    summary: 'Submit file evidence and optionally attach it to a task/requirements',
  })
  submitFile(
    @Param('projectId') projectId: string,
    @Body() dto: EvidenceSubmitDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    if (!file) {
      throw new BadRequestException('A file is required');
    }
    return this.evidenceSubmissionService.submitFile(
      projectId,
      dto,
      file,
      access,
    );
  }

  @Post('evidence/link')
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MEMBER)
  @ApiOperation({
    summary: 'Submit link evidence and optionally attach it to a task/requirements',
  })
  submitLink(
    @Param('projectId') projectId: string,
    @Body() dto: EvidenceLinkSubmitDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.evidenceSubmissionService.submitLink(
      projectId,
      dto,
      access,
    );
  }

  @Get('evidence/:evidenceId')
  @ApiOperation({ summary: 'Get project evidence details and revision history' })
  findOne(
    @Param('projectId') projectId: string,
    @Param('evidenceId') evidenceId: string,
  ) {
    return this.evidenceQueryService.findOne(projectId, evidenceId);
  }

  @Get('evidence/:evidenceId/file')
  @ApiOperation({
    summary: 'Download evidence file after checking current project membership',
  })
  openFile(
    @Param('projectId') projectId: string,
    @Param('evidenceId') evidenceId: string,
  ): Promise<StreamableFile> {
    return this.evidenceQueryService.openFile(projectId, evidenceId);
  }

  @Patch('evidence/:evidenceId')
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MEMBER)
  @UseInterceptors(evidenceFileInterceptor())
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary: 'Edit evidence while it is submitted or awaiting supplement',
  })
  update(
    @Param('projectId') projectId: string,
    @Param('evidenceId') evidenceId: string,
    @Body() dto: EvidenceUpdateDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.evidenceLifecycleService.update(
      projectId,
      evidenceId,
      dto,
      file,
      access,
    );
  }

  @Post('evidence/:evidenceId/withdraw')
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MEMBER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Withdraw evidence submitted by the current user' })
  withdraw(
    @Param('projectId') projectId: string,
    @Param('evidenceId') evidenceId: string,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.evidenceLifecycleService.withdraw(
      projectId,
      evidenceId,
      access,
    );
  }

  @Post('evidence/:evidenceId/replacements')
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MEMBER)
  @UseInterceptors(evidenceFileInterceptor())
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary: 'Replace approved evidence with a new version while retaining history',
  })
  replace(
    @Param('projectId') projectId: string,
    @Param('evidenceId') evidenceId: string,
    @Body() dto: EvidenceUpdateDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.evidenceSubmissionService.replace(
      projectId,
      evidenceId,
      dto,
      file,
      access,
    );
  }

  @Post('evidence/:evidenceId/reviews')
  @ProjectRoles(ProjectRole.OWNER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Approve evidence or request supplementary information',
    description: 'Reviewing evidence does not mark its task as Done.',
  })
  review(
    @Param('projectId') projectId: string,
    @Param('evidenceId') evidenceId: string,
    @Body() dto: EvidenceReviewDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.evidenceLifecycleService.review(
      projectId,
      evidenceId,
      dto,
      access,
    );
  }

}
