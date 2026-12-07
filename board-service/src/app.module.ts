import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CommonModule } from './common/common.module';
import { CommentsModule } from './modules/comments/comments.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { LabelsModule } from './modules/labels/labels.module';
import { ObjectLookupModule } from './modules/object-lookup/object-lookup.module';
import { RequirementsEvidenceModule } from './modules/requirements-evidence/requirements-evidence.module';
import { TaskResultsModule } from './modules/task-results/task-results.module';
import { ProjectRequirementsModule } from './modules/project-requirements/project-requirements.module';
import { TaskBlockersModule } from './modules/task-blockers/task-blockers.module';
import { TaskDependenciesModule } from './modules/task-dependencies/task-dependencies.module';
import { TaskExtensionsModule } from './modules/task-extensions/task-extensions.module';
import { TimeTrackingModule } from './modules/time-tracking/time-tracking.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { ReportSourceModule } from './modules/report-source/report-source.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    MongooseModule.forRoot(
      process.env.WORK_MONGO_URI ||
        'mongodb://dev:dev@localhost:27017/ptit_groupwork_work?authSource=admin',
      { serverSelectionTimeoutMS: 1500 },
    ),
    CommonModule,
    TasksModule,
    LabelsModule,
    CommentsModule,
    RequirementsEvidenceModule,
    TaskResultsModule,
    DocumentsModule,
    ObjectLookupModule,
    TimeTrackingModule,
    TaskDependenciesModule,
    TaskBlockersModule,
    TaskExtensionsModule,
    ProjectRequirementsModule,
    ReportSourceModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
