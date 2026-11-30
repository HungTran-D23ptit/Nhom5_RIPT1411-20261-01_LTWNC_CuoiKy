import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ProjectAccessContext,
  ProjectRole,
} from '../../common/access/project-access.types';
import { ProjectAccess } from '../../common/decorators/project-access.decorator';
import { RequireActiveProject } from '../../common/decorators/active-project.decorator';
import { ProjectRoles } from '../../common/decorators/project-roles.decorator';
import { ProjectMembershipGuard } from '../../common/guards/project-membership.guard';
import {
  AssignTaskDto,
  CreateTaskDto,
  DeleteTaskQueryDto,
  ReopenTaskDto,
  TaskCalendarDto,
  TaskFilterDto,
  TaskPageDto,
  UpdateTaskDto,
} from './task.dto';
import { TasksService } from './tasks.service';
import { TaskQueryService } from './task-query.service';

@ApiTags('Work - Tasks')
@ApiBearerAuth()
@UseGuards(ProjectMembershipGuard)
@Controller('work/projects/:projectId')
export class TasksController {
  constructor(
    private readonly tasks: TasksService,
    private readonly query: TaskQueryService,
  ) {}

  @Get('tasks')
  @ApiOperation({
    summary: 'List project tasks matching the combined filters',
    description: 'Use view=list to sort or group rows. Undated tasks appear last.',
  })
  list(@Param('projectId') projectId: string, @Query() dto: TaskFilterDto) {
    return this.query.list(projectId, dto);
  }

  @Post('tasks')
  @RequireActiveProject()
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MEMBER)
  @ApiOperation({ summary: 'Create an unassigned task' })
  create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateTaskDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.tasks.create(projectId, dto, access);
  }

  @Get('tasks/:taskId')
  @ApiOperation({ summary: 'Read a task and its unfinished prerequisites' })
  detail(
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
  ) {
    return this.tasks.detail(projectId, taskId);
  }

  @Patch('tasks/:taskId')
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MEMBER)
  @ApiOperation({
    summary: 'Update allowed task fields using its current version',
  })
  update(
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTaskDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.tasks.update(projectId, taskId, dto, access);
  }

  @Get('task-calendar')
  @ApiOperation({
    summary: 'List tasks overlapping a date range in this project',
  })
  calendar(
    @Param('projectId') projectId: string,
    @Query() dto: TaskCalendarDto,
  ) {
    return this.query.calendar(projectId, dto);
  }

  @Get('tasks/:taskId/history')
  @ApiOperation({ summary: 'Read versioned task changes, newest first' })
  history(
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Query() dto: TaskPageDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.tasks.history(projectId, taskId, dto, access);
  }

  @Patch('tasks/:taskId/assignee')
  @ProjectRoles(ProjectRole.OWNER, ProjectRole.MEMBER)
  @ApiOperation({
    summary: 'Assign or hand over a task using its current version',
  })
  assign(
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Body() dto: AssignTaskDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.tasks.assign(projectId, taskId, dto, access);
  }

  @Delete('tasks/:taskId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ProjectRoles(ProjectRole.OWNER)
  @ApiOperation({ summary: 'Soft-delete a task after checking its references' })
  remove(
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Query() dto: DeleteTaskQueryDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.tasks.remove(projectId, taskId, dto.version, access);
  }

  @Post('tasks/:taskId/reopen')
  @RequireActiveProject()
  @HttpCode(HttpStatus.OK)
  @ProjectRoles(ProjectRole.OWNER)
  @ApiOperation({ summary: 'Reopen a completed task with a reason' })
  reopen(
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Body() dto: ReopenTaskDto,
    @ProjectAccess() access: ProjectAccessContext,
  ) {
    return this.tasks.reopen(projectId, taskId, dto, access);
  }
}
