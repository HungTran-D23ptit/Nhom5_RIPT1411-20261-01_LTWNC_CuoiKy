import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Document, Filter } from 'mongodb';
import { Connection } from 'mongoose';
import { idFilter, idToString, projectIdFilter } from '../../../common/utils/id-filter';

const QUERY_TIMEOUT_MS = 1500;

/** Dữ liệu thô cho snapshot Báo cáo (analytics-service tự chuẩn hóa và tính toán). */
export interface ReportSourcePayload {
  tasks: Document[];
  results: Document[];
  evidences: Document[];
}

/**
 * Nguồn dữ liệu cho Báo cáo (Assessment 60–76) qua API nội bộ, thay cho việc analytics đọc thẳng Work DB.
 * Chỉ đọc; trả đúng các trường snapshot cần:
 * - tasks: trạng thái, hạn, lịch sử gia hạn (mục 45), người phụ trách, ngày tạo, mức ưu tiên.
 * - task_results: lần nộp PENDING/APPROVED và thời điểm duyệt.
 * - evidences: trạng thái minh chứng theo task (mục 63 — truy vết minh chứng).
 */
@Injectable()
export class ReportSourceService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async load(projectId: string): Promise<ReportSourcePayload> {
    const db = this.connection.db!;
    const project = projectIdFilter(projectId);
    const tasks = await db
      .collection('tasks')
      .find({ projectId: project, deletedAt: null } as Filter<Document>, {
        projection: {
          _id: 1,
          title: 1,
          status: 1,
          priority: 1,
          dueDate: 1,
          dueDateHistory: 1,
          createdAt: 1,
          assigneeId: 1,
          assigneeIds: 1,
          cancelled: 1,
        },
        maxTimeMS: QUERY_TIMEOUT_MS,
      })
      .toArray();
    const taskIds = tasks.map((task) => idToString(task._id));
    if (!taskIds.length) return { tasks: [], results: [], evidences: [] };
    const taskFilter = { $in: taskIds.flatMap((id) => idFilter(id).$in) };
    const [results, evidences] = await Promise.all([
      db
        .collection('task_results')
        .find(
          { projectId: project, taskId: taskFilter, status: { $in: ['PENDING', 'APPROVED'] } } as Filter<Document>,
          {
            projection: { _id: 0, taskId: 1, attempt: 1, status: 1, createdAt: 1, 'review.reviewedAt': 1 },
            maxTimeMS: QUERY_TIMEOUT_MS,
          },
        )
        .toArray(),
      db
        .collection('evidences')
        .find({ projectId: project, taskId: taskFilter } as Filter<Document>, {
          projection: { _id: 0, taskId: 1, status: 1 },
          maxTimeMS: QUERY_TIMEOUT_MS,
        })
        .toArray(),
    ]);
    return { tasks, results, evidences };
  }
}
