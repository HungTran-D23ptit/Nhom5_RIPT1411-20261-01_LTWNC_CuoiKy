import { Controller, Get, Headers, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProjectMembershipService } from './project-membership.service';

@ApiTags('Projects')
@ApiBearerAuth()
@Controller('workspaces/:workspaceId/projects')
export class WorkspaceProjectsController {
  constructor(private readonly memberships: ProjectMembershipService) {}

  @Get('mine')
  @ApiOperation({ summary: 'List workspace project IDs accessible to the authenticated user' })
  getMyProjects(
    @Param('workspaceId') workspaceId: string,
    @Headers('authorization') authorization?: string,
  ) {
    return this.memberships.getMyProjects(workspaceId, authorization);
  }
}
