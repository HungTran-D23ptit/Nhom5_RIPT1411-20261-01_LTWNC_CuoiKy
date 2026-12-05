import { Controller, Get, Injectable, Module, Optional, Param, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { CommonModule } from '../../common/common.module';
import { AnalyticsPermissionsService } from '../../common/access/analytics-permissions.service';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { AuthenticatedUser } from '../../common/auth/auth.types';
import { AnalysisTask, calculateOverview, validateSourceTasks } from './analysis.calculator';
import {
  buildTaskTraces,
  mapWorkTasks,
  SourceDataQuality,
  TaskSourceResult,
  WorkEvidenceRecord,
  WorkTaskRecord,
  WorkTaskResultRecord,
  WorkTimeEntryRecord,
} from './board-task.source';
import type { TaskTrace } from './analysis.calculator';

export const WORK_CONNECTION_NAME = 'work';
const WORK_QUERY_TIMEOUT_MS = 1500;

@Injectable()
export class AnalysisSource {
  constructor(
    @Optional() @InjectConnection(WORK_CONNECTION_NAME) private readonly workConnection?: Connection,
  ) {}

  async tasks(projectId: string): Promise<AnalysisTask[]> {
    return (await this.load(projectId)).tasks;
  }

  async load(projectId: string): Promise<TaskSourceResult> {
    return this.loadFromBoard(projectId);
  }

  private async loadFromBoard(projectId: string): Promise<TaskSourceResult> {
    const db = this.workConnection?.db;
    if (!db) throw new ServiceUnavailableException('Board work database is unavailable');
    const projectIds: (string | Types.ObjectId)[] = Types.ObjectId.isValid(projectId)
      ? [projectId, new Types.ObjectId(projectId)]
      : [projectId];
    try {
      const rawTasks = await db
        .collection<WorkTaskRecord>('tasks')
        .find(
          { projectId: { $in: projectIds }, deletedAt: null } as never,
          {
            projection: { _id: 1, title: 1, status: 1, priority: 1, dueDate: 1, dueDateHistory: 1, createdAt: 1, assigneeId: 1, assigneeIds: 1, cancelled: 1 },
            maxTimeMS: WORK_QUERY_TIMEOUT_MS,
          },
        )
        .toArray();
      const taskIds = rawTasks.map((t) => String(t._id));
      const rawResults = taskIds.length
        ? await db
            .collection<WorkTaskResultRecord>('task_results')
            .find(
              { projectId: { $in: projectIds }, taskId: { $in: taskIds }, status: { $in: ['PENDING', 'APPROVED'] } } as never,
              { projection: { _id: 0, taskId: 1, attempt: 1, status: 1, createdAt: 1, 'review.reviewedAt': 1 }, maxTimeMS: WORK_QUERY_TIMEOUT_MS },
            )
            .toArray()
        : [];
      const traces = await this.loadTraces(db, projectIds, taskIds);
      return mapWorkTasks(rawTasks, rawResults, traces);
    } catch {
      throw new ServiceUnavailableException('Board work database query failed');
    }
  }

  private async loadTraces(
    db: NonNullable<Connection['db']>,
    projectIds: (string | Types.ObjectId)[],
    taskIds: string[],
  ): Promise<Map<string, TaskTrace> | null> {
    if (!taskIds.length) return new Map();
    try {
      const [timeEntries, evidences] = await Promise.all([
        db
          .collection<WorkTimeEntryRecord>('time_entries')
          .find(
            { projectId: { $in: projectIds }, taskId: { $in: taskIds }, endedAt: { $ne: null } } as never,
            { projection: { _id: 0, taskId: 1, durationSeconds: 1 }, maxTimeMS: WORK_QUERY_TIMEOUT_MS },
          )
          .toArray(),
        db
          .collection<WorkEvidenceRecord>('evidences')
          .find(
            { projectId: { $in: projectIds }, taskId: { $in: taskIds } } as never,
            { projection: { _id: 0, taskId: 1, status: 1 }, maxTimeMS: WORK_QUERY_TIMEOUT_MS },
          )
          .toArray(),
      ]);
      return buildTaskTraces(timeEntries, evidences);
    } catch {
      return null;
    }
  }
}

@ApiTags('Analysis')
@ApiBearerAuth()
@Controller('analytics/projects/:projectId/analysis')
export class AnalysisController {
  constructor(
    private readonly access: AnalyticsPermissionsService,
    private readonly source: AnalysisSource,
  ) {}

  private async loadValidatedTasks(projectId: string): Promise<{ tasks: AnalysisTask[]; sourceQuality?: SourceDataQuality }> {
    const { tasks: rawTasks, sourceQuality } = await this.source.load(projectId);
    try {
      return { tasks: validateSourceTasks(rawTasks), ...(sourceQuality ? { sourceQuality } : {}) };
    } catch {
      throw new ServiceUnavailableException('Task analytics source returned invalid data');
    }
  }

  @Get('capabilities')
  @ResponseMessage('Lấy quyền phân tích và báo cáo của người dùng thành công')
  @ApiOperation({ summary: 'Resolve effective analytics/report permissions for current user in project' })
  @ApiParam({ name: 'projectId', example: 'project-id' })
  async capabilities(
    @Param('projectId') projectId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.access.resolve(user, projectId);
  }

  @Get('overview')
  @ResponseMessage('Lấy tổng quan phân tích dự án thành công')
  @ApiOperation({ summary: 'Compute live project task overview without date filtering' })
  @ApiParam({ name: 'projectId', example: 'project-id' })
  async overview(
    @Param('projectId') projectId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    await this.access.require(user, projectId, 'analytics.view');
    const { tasks, sourceQuality } = await this.loadValidatedTasks(projectId);
    return {
      ...calculateOverview(tasks),
      dataSource: 'BOARD',
      ...(sourceQuality ? { sourceQuality } : {}),
    };
  }

  @Get('workload')
  @ResponseMessage('Lấy phân bổ khối lượng công việc theo thành viên thành công')
  @ApiOperation({ summary: 'Compute active task workload grouped by assignee' })
  @ApiParam({ name: 'projectId', example: 'project-id' })
  async workload(
    @Param('projectId') projectId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    await this.access.require(user, projectId, 'analytics.view');
    const tasks = (await this.loadValidatedTasks(projectId)).tasks.filter((t) => !t.cancelled);
    calculateOverview(tasks);
    return [...new Set(tasks.map((t) => t.assigneeId))].map((userId) => ({
      userId,
      taskCount: tasks.filter((t) => t.assigneeId === userId).length,
    }));
  }
}

@Module({
  imports: [CommonModule],
  controllers: [AnalysisController],
  providers: [AnalysisSource],
  exports: [AnalysisSource],
})
export class AnalysisModule {}
