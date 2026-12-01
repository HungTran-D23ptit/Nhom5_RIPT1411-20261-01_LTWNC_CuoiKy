import { Controller, Get, Headers, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ProjectMembershipService } from './project-membership.service';

@ApiTags('Projects')
@ApiBearerAuth()
@Controller('projects/:projectId')
export class ProjectMembershipController {
  constructor(private readonly memberships: ProjectMembershipService) {}

  @Get('members/me')
  @ApiOperation({ summary: 'Get the authenticated user’s membership in a project' })
  @ApiQuery({ name: 'includeProjectStatus', required: false, type: Boolean })
  @ApiQuery({ name: 'requireExistingProject', required: false, type: Boolean })
  getMyMembership(
    @Param('projectId') projectId: string,
    @Headers('authorization') authorization: string | undefined,
    @Query('includeProjectStatus') includeProjectStatus?: string,
    @Query('requireExistingProject') requireExistingProject?: string,
  ) {
    return this.memberships.getMyMembership(
      projectId,
      authorization,
      includeProjectStatus === 'true',
      requireExistingProject === 'true',
    );
  }

  @Get('members/by-user/:userId')
  @ApiOperation({ summary: 'Look up an active assignee as project Owner' })
  getMember(
    @Param('projectId') projectId: string,
    @Param('userId') userId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.memberships.getMember(projectId, userId, authorization);
  }

  @Get('members')
  @ApiOperation({ summary: 'List active project memberships as project Owner' })
  getMembers(
    @Param('projectId') projectId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.memberships.getMembers(projectId, authorization);
  }

  @Get('policies/evidence')
  @ApiOperation({ summary: 'Read the project evidence policy' })
  getEvidencePolicy(
    @Param('projectId') projectId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.memberships.getEvidencePolicy(projectId, authorization);
  }
}
