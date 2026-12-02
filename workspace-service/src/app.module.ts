import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthClientService } from './common/auth-client.service';
import { BoardClientService } from './common/board-client.service';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { MailService } from './common/mail.service';
import { ResponseInterceptor } from './common/response.interceptor';
import { ProjectInvitationsController } from './projects/project-invitations.controller';
import { ProjectInvitationsService } from './projects/project-invitations.service';
import { ProjectMembershipController } from './projects/project-membership.controller';
import { ProjectMembershipService } from './projects/project-membership.service';
import { ProjectsController } from './projects/projects.controller';
import { ProjectsService } from './projects/projects.service';
import { WorkspaceProjectsController } from './projects/workspace-projects.controller';
import {
  ProjectInvitationEntity,
  ProjectInvitationSchema,
} from './schemas/project-invitation.schema';
import {
  ProjectMemberEntity,
  ProjectMemberSchema,
} from './schemas/project-member.schema';
import { ProjectEntity, ProjectSchema } from './schemas/project.schema';
import {
  UserPreferenceEntity,
  UserPreferenceSchema,
} from './schemas/user-preference.schema';
import { WorkspaceEntity, WorkspaceSchema } from './schemas/workspace.schema';
import { WorkspacesController } from './workspaces/workspaces.controller';
import { WorkspacesService } from './workspaces/workspaces.service';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: () => ({
        uri:
          process.env.MONGO_URI ||
          'mongodb://dev:dev@localhost:27017/ptit_groupwork_workspace?authSource=admin',
      }),
    }),
    MongooseModule.forFeature([
      { name: UserPreferenceEntity.name, schema: UserPreferenceSchema },
      { name: WorkspaceEntity.name, schema: WorkspaceSchema },
      { name: ProjectEntity.name, schema: ProjectSchema },
      { name: ProjectMemberEntity.name, schema: ProjectMemberSchema },
      { name: ProjectInvitationEntity.name, schema: ProjectInvitationSchema },
    ]),
  ],
  controllers: [
    AppController,
    WorkspaceProjectsController,
    WorkspacesController,
    ProjectInvitationsController,
    ProjectsController,
    ProjectMembershipController,
  ],
  providers: [
    AppService,
    AuthClientService,
    BoardClientService,
    MailService,
    WorkspacesService,
    ProjectsService,
    ProjectMembershipService,
    ProjectInvitationsService,
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule {}
