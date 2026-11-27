import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ProjectMembershipGuard } from '../../../common/guards/project-membership.guard';
import { ActivityQueryDto } from '../dtos/activity-query.dto';
import { ActivityQueryService } from '../services/activity-query.service';

@ApiTags('Project Activity Log')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Not a member of the project' })
@UseGuards(ProjectMembershipGuard)
@Controller('activities/projects/:projectId')
export class ActivitiesController {
  constructor(private readonly queryService: ActivityQueryService) {}

  @Get()
  @ApiOperation({ summary: 'List project activity, newest first (read-only)' })
  findMany(
    @Param('projectId') projectId: string,
    @Query() query: ActivityQueryDto,
  ) {
    return this.queryService.findMany(projectId, query);
  }

  @Get(':activityId')
  @ApiOperation({ summary: 'Get one activity entry of the project' })
  findOne(
    @Param('projectId') projectId: string,
    @Param('activityId') activityId: string,
  ) {
    return this.queryService.findOne(projectId, activityId);
  }
}
