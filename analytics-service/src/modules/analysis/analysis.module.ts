import { Controller, Get, Injectable, Module, Param, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { CommonModule } from '../../common/common.module';
import { AnalyticsPermissionsService } from '../../common/access/analytics-permissions.service';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { AuthenticatedUser } from '../../common/auth/auth.types';
import { AnalysisTask, calculateOverview, validateSourceTasks } from './analysis.calculator';

@Injectable()
export class AnalysisSource {
  constructor(private readonly config: ConfigService) {}

  async tasks(projectId: string): Promise<AnalysisTask[]> {
    if (
      this.config.get('ANALYTICS_DEV_MODE') === true &&
      this.config.get('NODE_ENV') === 'development' &&
      projectId === 'demo-analytics'
    ) {
      return [
        {
          id: 'demo-task-1',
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
    throw new ServiceUnavailableException('Board analytics source is not integrated yet');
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

  private async loadValidatedTasks(projectId: string): Promise<AnalysisTask[]> {
    const rawTasks = await this.source.tasks(projectId);
    try {
      return validateSourceTasks(rawTasks);
    } catch {
      throw new ServiceUnavailableException('Task analytics source returned invalid data');
    }
  }

  @Get('capabilities')
  @ApiOperation({ summary: 'Resolve effective analytics/report permissions for current user in project' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  async capabilities(
    @Param('projectId') projectId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    return this.access.resolve(user, projectId);
  }

  @Get('overview')
  @ApiOperation({ summary: 'Compute live project task overview without date filtering' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  async overview(
    @Param('projectId') projectId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    const context = await this.access.require(user, projectId, 'analytics.view');
    const tasks = await this.loadValidatedTasks(projectId);
    return {
      ...calculateOverview(tasks),
      dataSource: context.mode === 'development' ? 'DEVELOPMENT_FIXTURE' : 'BOARD',
    };
  }

  @Get('workload')
  @ApiOperation({ summary: 'Compute active task workload grouped by assignee' })
  @ApiParam({ name: 'projectId', example: 'demo-analytics' })
  async workload(
    @Param('projectId') projectId: string,
    @AuthUser() user: AuthenticatedUser,
  ) {
    await this.access.require(user, projectId, 'analytics.view');
    const tasks = (await this.loadValidatedTasks(projectId)).filter((t) => !t.cancelled);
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
