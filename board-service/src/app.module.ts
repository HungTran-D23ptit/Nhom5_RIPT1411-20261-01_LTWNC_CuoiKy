import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CommonModule } from './common/common.module';
import { CommentsModule } from './modules/comments/comments.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { LabelsModule } from './modules/labels/labels.module';
import { ObjectLookupModule } from './modules/object-lookup/object-lookup.module';
import { RequirementsEvidenceModule } from './modules/requirements-evidence/requirements-evidence.module';
import { TaskResultsModule } from './modules/task-results/task-results.module';
import { TasksModule } from './modules/tasks/tasks.module';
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
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
