import { Controller, Get, Headers, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProjectMembershipService } from './project-membership.service';

@ApiTags('Projects')
@ApiBearerAuth()
@Controller('projects/:projectId/members')
export class ProjectMembershipController {
  constructor(private readonly memberships: ProjectMembershipService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user’s membership in a project' })
  getMyMembership(
    @Param('projectId') projectId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.memberships.getMyMembership(projectId, authorization);
  }
}
