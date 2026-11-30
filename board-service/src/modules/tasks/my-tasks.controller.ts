import { Controller, Get, Headers, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MyTasksDto } from './task.dto';
import { TaskQueryService } from './task-query.service';

@ApiTags('Work - Tasks')
@ApiBearerAuth()
@Controller('work/my-tasks')
export class MyTasksController {
  constructor(private readonly tasks: TaskQueryService) {}

  @Get()
  @ApiOperation({ summary: 'List tasks assigned to the current user in accessible workspace projects' })
  list(@Query() query: MyTasksDto, @Headers('authorization') authorization?: string) {
    return this.tasks.myTasks(query, authorization);
  }
}
