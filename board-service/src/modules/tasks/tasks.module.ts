import { Module } from '@nestjs/common';
import { ChecklistController } from './checklist.controller';
import { ChecklistService } from './checklist.service';
import { TaskStoreModule } from './task-store.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [TaskStoreModule],
  controllers: [TasksController, ChecklistController],
  providers: [TasksService, ChecklistService],
})
export class TasksModule {}
