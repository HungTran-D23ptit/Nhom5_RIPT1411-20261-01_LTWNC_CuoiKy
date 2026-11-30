import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ProjectAccessContext } from '../../../common/access/project-access.types';
import { Paginated } from '../../../common/interfaces/api-response.interface';
import { idFilter } from '../../../common/utils/id-filter';
import { resolvePage, toPage } from '../../../common/utils/pagination';
import { WorkTaskRepository } from '../../work-shared/work-task.repository';
import { TimeEntryQueryDto } from '../dtos/time-entry.dto';
import { TimeEntryDocument, TimeEntryEntity } from '../schemas/time-entry.schema';
import {
  assertCanDeleteEntry,
  assertCanStartTimer,
  durationSeconds,
  effectiveSeconds,
  summarizeEntries,
  TimeSummary,
} from './time-tracking.rules';

export interface TimeEntryResponse {
  id: string;
  projectId: string;
  taskId: string;
  userId: string;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  running: boolean;
  note: string | null;
}

export interface TaskTimeEntriesResponse extends Paginated<TimeEntryResponse> {
  summary: TimeSummary;
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;
}

@Injectable()
export class TimeTrackingService {
  constructor(
    @InjectModel(TimeEntryEntity.name) private readonly entries: Model<TimeEntryDocument>,
    private readonly tasks: WorkTaskRepository,
  ) {}

  async start(projectId: string, taskId: string, access: ProjectAccessContext, note?: string): Promise<TimeEntryResponse> {
    const task = await this.tasks.requireActive(projectId, taskId);
    assertCanStartTimer(task, access);

    const running = await this.entries.findOne({ userId: access.userId, running: true }).lean();
    if (running) {
      throw new ConflictException(
        `A timer is already running on task ${running.taskId}. Stop it before starting a new one.`,
      );
    }
    try {
      const created = await this.entries.create({
        projectId,
        taskId: task.id,
        userId: access.userId,
        startedAt: new Date(),
        endedAt: null,
        durationSeconds: null,
        running: true,
        note: note?.trim() || null,
      });
      return this.toResponse(created.toObject(), new Date());
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('A timer is already running. Stop it before starting a new one.');
      }
      throw error;
    }
  }

  async stop(projectId: string, taskId: string, access: ProjectAccessContext, note?: string): Promise<TimeEntryResponse> {
    const running = await this.entries
      .findOne({ projectId, taskId, userId: access.userId, running: true })
      .lean();
    if (!running) {
      throw new NotFoundException('You have no running timer on this task');
    }
    const endedAt = new Date();
    const update: Record<string, unknown> = {
      endedAt,
      durationSeconds: durationSeconds(running.startedAt, endedAt),
    };
    if (note !== undefined) update.note = note.trim() || null;
    const stopped = await this.entries
      .findOneAndUpdate(
        { _id: running._id, running: true },
        { $set: update, $unset: { running: 1 } },
        { new: true },
      )
      .lean();
    if (!stopped) {
      throw new ConflictException('The timer was already stopped');
    }
    return this.toResponse(stopped, endedAt);
  }

  async list(projectId: string, taskId: string, query: TimeEntryQueryDto): Promise<TaskTimeEntriesResponse> {
    await this.tasks.requireActive(projectId, taskId);
    const now = new Date();
    const page = resolvePage(query);
    const filter = { projectId, taskId };
    const [documents, total, all] = await Promise.all([
      this.entries.find(filter).sort({ startedAt: -1 }).skip(page.skip).limit(page.limit).lean(),
      this.entries.countDocuments(filter),
      this.entries.find(filter, { userId: 1, startedAt: 1, endedAt: 1, durationSeconds: 1 }).lean(),
    ]);
    return {
      ...toPage(documents, total, page, (doc) => this.toResponse(doc, now)),
      summary: summarizeEntries(all, now),
    };
  }

  async remove(projectId: string, taskId: string, entryId: string, access: ProjectAccessContext): Promise<void> {
    const entry = await this.entries.findOne({ _id: idFilter(entryId), projectId, taskId }).lean();
    if (!entry) throw new NotFoundException('Time entry was not found');
    assertCanDeleteEntry(entry, access);
    await this.entries.deleteOne({ _id: entry._id, running: { $ne: true } });
  }

  async myRunning(access: ProjectAccessContext): Promise<TimeEntryResponse | null> {
    const running = await this.entries.findOne({ userId: access.userId, running: true }).lean();
    return running ? this.toResponse(running, new Date()) : null;
  }

  /** Tổng giờ theo task và người trong dự án — phục vụ truy vết thời gian của Báo cáo (mục 63). */
  async projectSummary(projectId: string): Promise<{ tasks: ({ taskId: string } & TimeSummary)[]; totalSeconds: number }> {
    const now = new Date();
    const all = await this.entries
      .find({ projectId }, { taskId: 1, userId: 1, startedAt: 1, endedAt: 1, durationSeconds: 1 })
      .lean();
    const byTask = new Map<string, typeof all>();
    for (const entry of all) {
      const list = byTask.get(entry.taskId) ?? [];
      list.push(entry);
      byTask.set(entry.taskId, list);
    }
    const tasks = [...byTask.entries()].map(([taskId, list]) => ({ taskId, ...summarizeEntries(list, now) }));
    return { tasks, totalSeconds: tasks.reduce((sum, t) => sum + t.totalSeconds, 0) };
  }

  private toResponse(
    doc: Pick<TimeEntryEntity, 'projectId' | 'taskId' | 'userId' | 'startedAt' | 'endedAt' | 'durationSeconds' | 'note'> & { _id: unknown },
    now: Date,
  ): TimeEntryResponse {
    return {
      id: String(doc._id),
      projectId: doc.projectId,
      taskId: doc.taskId,
      userId: doc.userId,
      startedAt: doc.startedAt.toISOString(),
      endedAt: doc.endedAt ? doc.endedAt.toISOString() : null,
      durationSeconds: effectiveSeconds(doc, now),
      running: !doc.endedAt,
      note: doc.note ?? null,
    };
  }
}
