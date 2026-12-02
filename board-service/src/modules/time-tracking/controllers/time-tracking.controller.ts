import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ProjectAccessContext } from '../../../common/access/project-access.types';
import { LogActivity } from '../../../common/decorators/log-activity.decorator';
import { ProjectAccess } from '../../../common/decorators/project-access.decorator';
import { ProjectRoles } from '../../../common/decorators/project-roles.decorator';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { ProjectMembershipGuard } from '../../../common/guards/project-membership.guard';
import { WORK_ROLES } from '../../work-shared/work-policy';
import { TimeEntryQueryDto, TimerNoteDto } from '../dtos/time-entry.dto';
import { TimeEntryResponse, TimeTrackingService } from '../services/time-tracking.service';

@ApiTags('Work - Time Tracking')
@ApiBearerAuth()
@UseGuards(ProjectMembershipGuard)
@Controller('work/projects/:projectId')
export class TimeTrackingController {
  constructor(private readonly service: TimeTrackingService) {}

  @Post('tasks/:taskId/time-entries/start')
  @ProjectRoles(...WORK_ROLES.contributors)
  @ResponseMessage('Bắt đầu bấm giờ công việc thành công')
  @LogActivity<TimeEntryResponse>({
    action: 'TIMER_STARTED',
    entityType: 'TASK',
    entityId: ({ response }) => response.taskId,
    summary: () => 'Started a work timer',
    metadata: ({ response }) => ({ timeEntryId: response.id }),
  })
  @ApiOperation({ summary: 'Start a timer on a task (assignee only, one running timer per user)' })
  @ApiResponse({ status: 403, description: 'Viewer, or not the task assignee' })
  @ApiResponse({ status: 409, description: 'Task done, or a timer is already running' })
  start(
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Body() dto: TimerNoteDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.service.start(projectId, taskId, access, dto.note);
  }

  @Post('tasks/:taskId/time-entries/stop')
  @HttpCode(HttpStatus.OK)
  @ProjectRoles(...WORK_ROLES.contributors)
  @ResponseMessage('Dừng bấm giờ công việc thành công')
  @LogActivity<TimeEntryResponse>({
    action: 'TIMER_STOPPED',
    entityType: 'TASK',
    entityId: ({ response }) => response.taskId,
    summary: ({ response }) => `Stopped a work timer (${Math.round(response.durationSeconds / 60)} min)`,
    metadata: ({ response }) => ({ timeEntryId: response.id, durationSeconds: response.durationSeconds }),
  })
  @ApiOperation({ summary: 'Stop my running timer on this task' })
  @ApiResponse({ status: 404, description: 'No running timer on this task' })
  stop(
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Body() dto: TimerNoteDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.service.stop(projectId, taskId, access, dto.note);
  }

  @Get('tasks/:taskId/time-entries')
  @ResponseMessage('Lấy danh sách thời gian làm việc của công việc thành công')
  @ApiOperation({ summary: 'List time entries of a task with total time per member' })
  list(@Param('projectId') projectId: string, @Param('taskId') taskId: string, @Query() query: TimeEntryQueryDto) {
    return this.service.list(projectId, taskId, query);
  }

  @Delete('tasks/:taskId/time-entries/:entryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ProjectRoles(...WORK_ROLES.contributors)
  @ApiOperation({ summary: 'Delete a stopped time entry (own entry, or Owner)' })
  remove(
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Param('entryId') entryId: string,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.service.remove(projectId, taskId, entryId, access);
  }

  @Get('time-entries/running')
  @ResponseMessage('Lấy phiên bấm giờ đang chạy thành công')
  @ApiOperation({ summary: 'Get my running timer (any task), or null' })
  running(@ProjectAccess() access: ProjectAccessContext) {
    return this.service.myRunning(access);
  }

  @Get('time-entries/summary')
  @ResponseMessage('Lấy tổng hợp thời gian làm việc của dự án thành công')
  @ApiOperation({ summary: 'Total tracked time per task and member in the project' })
  summary(@Param('projectId') projectId: string) {
    return this.service.projectSummary(projectId);
  }
}
