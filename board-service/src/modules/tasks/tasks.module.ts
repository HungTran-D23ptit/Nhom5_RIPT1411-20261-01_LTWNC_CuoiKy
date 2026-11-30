import { Module } from '@nestjs/common';
import { TaskStoreModule } from './task-store.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [TaskStoreModule],
  controllers: [TasksController],
  providers: [TasksService],
})
export class TasksModule {}
