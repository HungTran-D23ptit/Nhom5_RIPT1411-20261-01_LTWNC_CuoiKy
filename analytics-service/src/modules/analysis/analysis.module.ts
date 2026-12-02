import { Controller, Get, Injectable, Module, Optional, Param, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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
    private readonly config: ConfigService,
    @Optional() @InjectConnection(WORK_CONNECTION_NAME) private readonly workConnection?: Connection,
  ) {}

  async tasks(projectId: string): Promise<AnalysisTask[]> {
    return (await this.load(projectId)).tasks;
  }

  /** Development fixture cho `demo-analytics`; các dự án khác đọc trực tiếp Board (Work DB). */
  async load(projectId: string): Promise<TaskSourceResult> {
    const fixture = this.developmentFixture(projectId);
    if (fixture) return { tasks: fixture };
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

  /**
   * Mục 63: dấu vết thời gian (time_entries) và minh chứng (evidences) theo task.
   * Lỗi đọc phần này không chặn báo cáo: trả `null` để snapshot đánh dấu `traceUnavailable`.
   */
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

  private developmentFixture(projectId: string): AnalysisTask[] | null {
    if (
      this.config.get('ANALYTICS_DEV_MODE') === true &&
      this.config.get('NODE_ENV') === 'development' &&
      projectId === 'demo-analytics'
    ) {
      return [
        {
          id: 'demo-task-1',
          trace: { trackedSeconds: 19800, timeEntryCount: 3, evidenceCount: 2, approvedEvidenceCount: 2 }, // mục 63: dấu vết mẫu (bấm giờ + minh chứng)
          title: 'Thiết kế schema báo cáo snapshot bất biến',
          priority: 'HIGH',
          requirements: [
            'REQ-01: Lưu bất biến snapshot tại thời điểm bấm tạo',
            'REQ-02: Kiểm tra unique index chuỗi phiên bản',
          ],
          note: 'Đính kèm bộ kiểm thử schema validation đầy đủ trước khi duyệt.',
          assigneeId: 'demo-member-1',
          status: 'DONE',
          createdAt: '2026-11-20T02:00:00Z', // 2026-11-20 09:00 Asia/Ho_Chi_Minh
          dueAt: '2026-11-25T10:00:00Z',
          approvedSubmission: {
            submittedAt: '2026-11-25T09:00:00Z', // 2026-11-25 16:00 Asia/Ho_Chi_Minh
            dueAt: '2026-11-25T10:00:00Z',
            approvedAt: '2026-11-25T14:30:00Z', // 2026-11-25 21:30 Asia/Ho_Chi_Minh
          },
        },
        {
          id: 'demo-task-2',
          trace: { trackedSeconds: 10800, timeEntryCount: 2, evidenceCount: 1, approvedEvidenceCount: 1 }, // mục 63: dấu vết mẫu (bấm giờ + minh chứng)
          title: 'Xây dựng bộ lọc khoảng ngày giờ Việt Nam',
          priority: 'MEDIUM',
          requirements: [
            'REQ-03: Bao gồm trọn ngày kết thúc theo múi giờ UTC+7',
            'REQ-04: Không tự suy diễn mốc ngày bị thiếu',
          ],
          note: 'Cần bổ sung test biên nửa đêm 00:00 giờ Việt Nam.',
          assigneeId: 'demo-member-2',
          status: 'DONE',
          createdAt: '2026-11-21T03:30:00Z', // 2026-11-21 10:30 Asia/Ho_Chi_Minh
          dueAt: '2026-11-25T10:00:00Z',
          approvedSubmission: {
            submittedAt: '2026-11-26T16:00:00Z', // 2026-11-26 23:00 Asia/Ho_Chi_Minh (late 30h -> score 8)
            dueAt: '2026-11-25T10:00:00Z',
            approvedAt: '2026-11-27T01:15:00Z', // 2026-11-27 08:15 Asia/Ho_Chi_Minh (next VN calendar day)
          },
        },
        {
          id: 'demo-task-3',
          trace: { trackedSeconds: 9000, timeEntryCount: 2, evidenceCount: 1, approvedEvidenceCount: 0 }, // mục 63: dấu vết mẫu (bấm giờ + minh chứng)
          title: 'Đồng bộ giao diện danh sách & lịch sử phiên bản',
          priority: 'HIGH',
          requirements: [
            'REQ-05: Đồng bộ bảng màu & dark mode phong cách Plane',
          ],
          note: 'Đang chờ Owner nghiệm thu giao diện danh sách và chuyển đổi v1/v2.',
          assigneeId: 'demo-member-1',
          status: 'IN_REVIEW',
          createdAt: '2026-11-22T08:00:00Z', // 2026-11-22 15:00 Asia/Ho_Chi_Minh
          dueAt: '2026-11-25T10:00:00Z',
          currentSubmission: {
            submittedAt: '2026-11-25T09:30:00Z', // 2026-11-25 16:30 Asia/Ho_Chi_Minh (active submission awaiting review)
            dueAt: '2026-11-25T10:00:00Z',
          },
        },
        {
          id: 'demo-task-4',
          trace: { trackedSeconds: 2700, timeEntryCount: 1, evidenceCount: 0, approvedEvidenceCount: 0 }, // mục 63: dấu vết mẫu (bấm giờ + minh chứng)
          title: 'Tích hợp đối soát khóa chuỗi phiên bản báo cáo',
          priority: 'URGENT',
          requirements: [
            'REQ-06: Chặn xóa bản nguồn có phiên bản con tham chiếu (HTTP 409)',
            'REQ-07: Đối soát phục hồi khóa an toàn khi MongoDB lỗi hoặc restart',
          ],
          note: 'Ưu tiên xử lý dứt điểm trước khi xuất báo cáo nghiệm thu.',
          assigneeId: 'demo-member-2',
          status: 'IN_PROGRESS',
          createdAt: '2026-11-24T17:30:00Z', // 2026-11-25 00:30 Asia/Ho_Chi_Minh (UTC Nov 24 -> VN Nov 25)
          dueAt: '2026-11-26T10:00:00Z',
        },
      ];
    }
    return null;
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
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  async capabilities(
    @Param('projectId') projectId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.access.resolve(user, projectId);
  }

  @Get('overview')
  @ResponseMessage('Lấy tổng quan phân tích dự án thành công')
  @ApiOperation({ summary: 'Compute live project task overview without date filtering' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  async overview(
    @Param('projectId') projectId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    const context = await this.access.require(user, projectId, 'analytics.view');
    const { tasks, sourceQuality } = await this.loadValidatedTasks(projectId);
    return {
      ...calculateOverview(tasks),
      dataSource: context.mode === 'development' ? 'DEVELOPMENT_FIXTURE' : 'BOARD',
      ...(sourceQuality ? { sourceQuality } : {}),
    };
  }

  @Get('workload')
  @ResponseMessage('Lấy phân bổ khối lượng công việc theo thành viên thành công')
  @ApiOperation({ summary: 'Compute active task workload grouped by assignee' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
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
