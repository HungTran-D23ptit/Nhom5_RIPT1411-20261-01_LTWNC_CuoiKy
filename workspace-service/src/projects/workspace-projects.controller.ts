import { Controller, Get, Headers, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProjectMembershipService } from './project-membership.service';

@ApiTags('Projects')
@ApiBearerAuth()
@Controller('workspaces')
export class WorkspaceProjectsController {
  constructor(private readonly memberships: ProjectMembershipService) {}

  @Get('projects/mine')
  @ApiOperation({ summary: 'List project IDs accessible to the authenticated user across workspaces' })
  getAllMyProjects(@Headers('authorization') authorization?: string) {
    return this.memberships.getMyProjects(authorization);
  }

  @Get(':workspaceId/projects/mine')
  @ApiOperation({ summary: 'List workspace project IDs accessible to the authenticated user' })
  getMyProjects(
    @Param('workspaceId') workspaceId: string,
    @Headers('authorization') authorization?: string,
  ) {
    return this.memberships.getMyProjects(authorization, workspaceId);
  }
}
