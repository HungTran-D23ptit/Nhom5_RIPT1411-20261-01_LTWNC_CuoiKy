import { Module } from '@nestjs/common';
import { TaskUnblockNotifier } from './task-unblock.notifier';
import { WorkTaskRepository } from './work-task.repository';

@Module({
  providers: [WorkTaskRepository, TaskUnblockNotifier],
  exports: [WorkTaskRepository, TaskUnblockNotifier],
})
export class WorkSharedModule {}
