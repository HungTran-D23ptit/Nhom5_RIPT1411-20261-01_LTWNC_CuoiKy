import { Module } from '@nestjs/common';
import { WorkTaskRepository } from './work-task.repository';

@Module({
  providers: [WorkTaskRepository],
  exports: [WorkTaskRepository],
})
export class WorkSharedModule {}
