import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { AuthenticatedUser } from '../../../common/auth/auth.types';
import { AuthUser } from '../../../common/decorators/auth-user.decorator';
import { ApiErrorResponseDto, SwaggerResponse } from '../../../common/dtos/api-response.dto';
import { CreateReportVersionDto } from '../dtos/create-report-version.dto';
import { CreateReportDto } from '../dtos/create-report.dto';
import { DeleteReportQueryDto } from '../dtos/delete-report-query.dto';
import { ExportReportQueryDto } from '../dtos/export-report-query.dto';
import { ListReportsQueryDto } from '../dtos/list-reports-query.dto';
import { RefreshReportDto } from '../dtos/refresh-report.dto';
import {
  ReportDeleteResultDto,
  ReportDetailResponseDto,
  ReportListResponseDto,
  ReportUpdateResultDto,
  ReportVersionHistoryResponseDto,
} from '../dtos/report-response.dto';
import { UpdateReportDto } from '../dtos/update-report.dto';
import {
  MemberCommentDto,
  MemberCommentResultDto,
  ReportRevisionDto,
  ReportShareResultDto,
  ShareReportDto,
  ReportStatusTransitionResultDto,
} from '../dtos/report-workflow.dto';
import { ReportsService } from '../services/reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Missing or invalid Bearer token' })
@ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Insufficient project permissions' })
@ApiServiceUnavailableResponse({ type: ApiErrorResponseDto, description: 'Auth, permissions, or task source unavailable' })
@Controller('analytics/projects/:projectId/reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a PROJECT or PERSONAL snapshot report (v1, DRAFT)' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiCreatedResponse({ type: SwaggerResponse(ReportDetailResponseDto) })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiUnprocessableEntityResponse({ type: ApiErrorResponseDto, description: 'Not enough non-cancelled tasks to snapshot' })
  create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateReportDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.create(projectId, dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'List visible reports in project with pagination' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiOkResponse({ type: SwaggerResponse(ReportListResponseDto) })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  list(
    @Param('projectId') projectId: string,
    @AuthUser() user: AuthenticatedUser,
    @Query() query: ListReportsQueryDto,
  ) {
    return this.reportsService.list(projectId, user, query.page, query.limit);
  }

  @Get(':reportId')
  @ApiOperation({ summary: 'Get report detail (redacts task snapshot for public PROJECT readers)' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiOkResponse({ type: SwaggerResponse(ReportDetailResponseDto) })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  detail(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.detail(projectId, reportId, user);
  }

  @Get(':reportId/versions')
  @ApiOperation({ summary: 'List visible versions in the same report series filtered by caller permissions' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiOkResponse({ type: SwaggerResponse(ReportVersionHistoryResponseDto) })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  listVersions(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.listVersions(projectId, reportId, user);
  }

  @Get(':reportId/export')
  @ApiOperation({
    summary: 'Export report snapshot as Excel (.xlsx), CSV (.csv), or PDF (.pdf) enforcing caller permissions',
  })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiProduces(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'application/pdf',
  )
  @ApiOkResponse({ description: 'Binary report export stream (.xlsx, .csv, or .pdf)' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  exportReport(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @Query() query: ExportReportQueryDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.exportReport(projectId, reportId, query.format ?? 'xlsx', user);
  }

  @Post(':reportId/refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Refresh snapshot of a DRAFT report atomically with optimistic revision and reset aiStatus to PENDING' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiOkResponse({ type: SwaggerResponse(ReportDetailResponseDto) })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Report is not DRAFT or revision mismatch' })
  @ApiUnprocessableEntityResponse({ type: ApiErrorResponseDto })
  refresh(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @Body() dto: RefreshReportDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.refresh(projectId, reportId, dto, user);
  }

  @Post(':reportId/versions')
  @ApiOperation({ summary: 'Create a new DRAFT version in the same report series without modifying the previous version' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiCreatedResponse({ type: SwaggerResponse(ReportDetailResponseDto) })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Concurrent version creation conflict' })
  @ApiUnprocessableEntityResponse({ type: ApiErrorResponseDto })
  createVersion(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @Body() dto: CreateReportVersionDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.createVersion(projectId, reportId, dto, user);
  }

  @Patch(':reportId')
  @ApiOperation({ summary: 'Update draft title or ownerComment with optimistic revision concurrency' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiOkResponse({ type: SwaggerResponse(ReportUpdateResultDto) })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Report is not DRAFT or revision mismatch' })
  update(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @Body() dto: UpdateReportDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.update(projectId, reportId, dto, user);
  }

  @Post(':reportId/finalize')
  @HttpCode(200)
  @ApiOperation({ summary: 'Finalize a DRAFT report (DRAFT -> FINALIZED); content becomes locked' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiOkResponse({ type: SwaggerResponse(ReportStatusTransitionResultDto) })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Report is not DRAFT or revision mismatch' })
  finalize(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @Body() dto: ReportRevisionDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.finalize(projectId, reportId, dto.revision, user);
  }

  @Post(':reportId/publish')
  @HttpCode(200)
  @ApiOperation({ summary: 'Publish a FINALIZED report (FINALIZED -> PUBLISHED) to members per permissions' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiOkResponse({ type: SwaggerResponse(ReportStatusTransitionResultDto) })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Report is not FINALIZED or revision mismatch' })
  publish(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @Body() dto: ReportRevisionDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.publish(projectId, reportId, dto.revision, user);
  }

  @Put(':reportId/member-comments/:memberId')
  @ApiOperation({ summary: 'Set (or clear with empty content) the Owner comment for one member in a DRAFT project report' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiParam({ name: 'memberId', example: 'demo-member-1' })
  @ApiOkResponse({ type: SwaggerResponse(MemberCommentResultDto) })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Report is not DRAFT or revision mismatch' })
  upsertMemberComment(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @Param('memberId') memberId: string,
    @Body() dto: MemberCommentDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.upsertMemberComment(projectId, reportId, memberId, dto.revision, dto.content, user);
  }

  @Put(':reportId/viewers')
  @ApiOperation({ summary: 'Share a PERSONAL report: replace the list of members allowed to view it (empty revokes all)' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiOkResponse({ type: SwaggerResponse(ReportShareResultDto) })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Revision mismatch' })
  share(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @Body() dto: ShareReportDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.shareReport(projectId, reportId, dto.revision, dto.viewerIds, user);
  }

  @Delete(':reportId')
  @ApiOperation({ summary: 'Delete a DRAFT report matching expected revision' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  @ApiParam({ name: 'reportId', example: '6748e1a2b3c4d5e6f7a8b9c0' })
  @ApiOkResponse({ type: SwaggerResponse(ReportDeleteResultDto) })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Report is not DRAFT or revision mismatch' })
  remove(
    @Param('projectId') projectId: string,
    @Param('reportId') reportId: string,
    @Query() query: DeleteReportQueryDto,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.remove(projectId, reportId, query.revision, user);
  }
}
