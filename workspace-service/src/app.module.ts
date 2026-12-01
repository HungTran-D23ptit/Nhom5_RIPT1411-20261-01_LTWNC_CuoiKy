import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ProjectMembershipController } from './projects/project-membership.controller';
import { ProjectMembershipService } from './projects/project-membership.service';
import { WorkspaceProjectsController } from './projects/workspace-projects.controller';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: () => ({
        uri:
          process.env.MONGO_URI ||
          'mongodb://dev:dev@localhost:27017/ptit_groupwork?authSource=admin',
      }),
    }),
  ],
  controllers: [AppController, ProjectMembershipController, WorkspaceProjectsController],
  providers: [AppService, ProjectMembershipService],
})
export class AppModule {}
