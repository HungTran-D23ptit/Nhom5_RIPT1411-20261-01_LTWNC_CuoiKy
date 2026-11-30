import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ClientSession, Connection, mongo, Types } from 'mongoose';
import { workIds, WorkTask } from '../../analysis/work-task-data';
import { ReportSnapshotRecord } from '../interfaces/report.types';

@Injectable()
export class ReportTaskReferences {
  constructor(
    @InjectConnection() private readonly reports: Connection,
    @InjectConnection('work') private readonly work: Connection,
  ) {}

  async write<T>(
    projectId: string,
    snapshot: ReportSnapshotRecord,
    save: (session?: ClientSession) => Promise<T>,
  ): Promise<T> {
    if (snapshot.dataSource === 'DEVELOPMENT_FIXTURE') return save();
    const reportsDb = process.env.TASK_REPORTS_DB || 'groupwork_analytics';
    if (this.reports.name !== reportsDb) {
      throw new ServiceUnavailableException(
        'TASK_REPORTS_DB must match the Analytics database',
      );
    }

    const workDb = this.reports.getClient().db(this.work.name);
    const locks = workDb.collection<{ _id: string; revision: number }>(
      'task_project_locks',
    );
    const lockId = Types.ObjectId.isValid(projectId)
      ? new Types.ObjectId(projectId).toHexString()
      : projectId;
    try {
      try {
        await locks.updateOne(
          { _id: lockId },
          { $setOnInsert: { revision: 0 } },
          { upsert: true, timeoutMS: 500 },
        );
      } catch (error) {
        if (!(error instanceof mongo.MongoServerError && error.code === 11000))
          throw error;
      }
      return await this.reports.getClient().withSession((session) =>
        session.withTransaction(
          async () => {
            // Board takes the same lock before checking references and deleting a task.
            await locks.updateOne(
              { _id: lockId },
              { $inc: { revision: 1 } },
              { session },
            );
            const ids = snapshot.tasks.map((task) => task.id);
            const tasks = await workDb
              .collection<WorkTask>('tasks')
              .find(
                {
                  projectId: { $in: workIds(projectId) },
                  _id: { $in: ids.flatMap(workIds) },
                  deletedAt: null,
                },
                { projection: { _id: 1 }, session },
              )
              .toArray();
            const activeIds = new Set(tasks.map((task) => String(task._id)));
            if (ids.some((id) => !activeIds.has(id))) {
              throw new ConflictException(
                'A task in the snapshot is no longer available. Capture the snapshot again.',
              );
            }
            return save(session);
          },
          {
            readConcern: { level: 'snapshot' },
            writeConcern: { w: 'majority' },
            timeoutMS: 1500,
          },
        ),
      );
    } catch (error) {
      if (
        error instanceof mongo.MongoNetworkError ||
        error instanceof mongo.MongoServerSelectionError ||
        error instanceof mongo.MongoOperationTimeoutError ||
        (error instanceof mongo.MongoServerError &&
          [13, 20, 50, 262].includes(Number(error.code)))
      ) {
        throw new ServiceUnavailableException(
          'The report task reference check is unavailable',
        );
      }
      throw error;
    }
  }
}
