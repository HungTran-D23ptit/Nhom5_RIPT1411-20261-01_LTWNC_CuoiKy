import { Module } from '@nestjs/common';
import { KanbanController } from '../kanban/kanban.controller';
import { KanbanService } from '../kanban/kanban.service';
import { ChecklistController } from './checklist.controller';
import { ChecklistService } from './checklist.service';
import { MyTasksController } from './my-tasks.controller';
import { TaskQueryService } from './task-query.service';
import { TaskStoreModule } from './task-store.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [TaskStoreModule],
  controllers: [TasksController, ChecklistController, KanbanController, MyTasksController],
  providers: [TasksService, ChecklistService, KanbanService, TaskQueryService],
})
export class TasksModule {}
