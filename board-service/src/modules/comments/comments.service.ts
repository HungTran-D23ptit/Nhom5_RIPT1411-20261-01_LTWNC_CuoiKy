import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ObjectId, UpdateFilter } from 'mongodb';
import { randomUUID } from 'node:crypto';
import { canWrite, ProjectAccessContext } from '../../common/access/project-access.types';
import { ActivityPublisherService } from '../../common/services/activity-publisher.service';
import { canonicalId, idToString } from '../../common/utils/id-filter';
import { resolvePage, toPage } from '../../common/utils/pagination';
import { TaskPageDto } from '../tasks/task.dto';
import { taskAssignees, TaskRecord } from '../tasks/task.model';
import { TaskStore } from '../tasks/task-store.service';
import { CreateCommentDto, UpdateCommentDto } from './comment.dto';

interface TaskComment {
  _id: ObjectId;
  projectId: string;
  taskId: string;
  authorId: string;
  content: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  deletedBy: string | null;
}

@Injectable()
export class CommentsService implements OnModuleInit {
  constructor(
    private readonly store: TaskStore,
    private readonly activity: ActivityPublisherService,
  ) {}

  private get comments() {
    return this.store.database.collection<TaskComment>('task_comments');
  }

  async onModuleInit() {
    await this.comments.createIndex({ projectId: 1, taskId: 1, deletedAt: 1, createdAt: -1, _id: -1 });
  }

  async list(projectId: string, taskId: string, query: TaskPageDto) {
    const task = await this.store.get(projectId, taskId);
    const filter = { ...this.taskScope(task), deletedAt: null };
    const page = resolvePage(query);
    const [comments, total] = await Promise.all([
      this.comments.find(filter).sort({ createdAt: -1, _id: -1 }).skip(page.skip).limit(page.limit).toArray(),
      this.comments.countDocuments(filter),
    ]);
    return toPage(comments, total, page, this.toResponse);
  }

  create(projectId: string, taskId: string, dto: CreateCommentDto, access: ProjectAccessContext) {
    this.assertWriter(access);
    return this.store.transaction(projectId, async (session) => {
      const task = await this.store.get(projectId, taskId, session);
      const now = new Date();
      const comment: TaskComment = {
        _id: new ObjectId(),
        ...this.taskScope(task),
        authorId: access.userId,
        content: dto.content,
        version: 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        deletedBy: null,
      };
      await this.comments.insertOne(comment, { session });
      const recipients = Array.from(
        new Set(
          [...taskAssignees(task), task.createdBy].filter(
            (id): id is string => typeof id === 'string' && id.length > 0 && id !== access.userId,
          ),
        ),
      );
      const taskIdStr = idToString(task._id);
      const taskLabel = task.code
        ? `${task.code}${task.title ? ` - ${task.title}` : ''}`
        : (task.title || 'công việc');
      const snippet = dto.content.trim().slice(0, 140);
      const actorPrefix = access.userName ? `${access.userName} đã` : 'Đã';
      await this.activity.queue(
        {
          eventId: randomUUID(),
          source: 'WORK',
          projectId: canonicalId(projectId),
          actorId: access.userId,
          actorName: access.userName?.slice(0, 120) ?? null,
          action: 'TASK_COMMENT_ADDED',
          entityType: 'TASK',
          entityId: taskIdStr,
          summary: `${actorPrefix} bình luận trên "${taskLabel}": ${snippet}`,
          metadata: { commentId: comment._id.toHexString(), taskId: taskIdStr },
          occurredAt: now.toISOString(),
          ...(recipients.length > 0
            ? {
                notification: {
                  recipientIds: recipients,
                  type: 'TASK_COMMENT_ADDED',
                  title: `Bình luận mới trên công việc "${taskLabel}"`,
                  target: { type: 'TASK', id: taskIdStr, taskId: taskIdStr },
                },
              }
            : {}),
        },
        session,
      );
      return this.toResponse(comment);
    });
  }

  async update(
    projectId: string,
    taskId: string,
    commentId: string,
    dto: UpdateCommentDto,
    access: ProjectAccessContext,
  ) {
    const comment = await this.change(projectId, taskId, commentId, dto.version, access, (current, now) => {
      if (current.content === dto.content) return null;
      return {
        $set: { content: dto.content, updatedAt: now },
        $inc: { version: 1 },
      };
    });
    return this.toResponse(comment);
  }

  async remove(
    projectId: string,
    taskId: string,
    commentId: string,
    version: number,
    access: ProjectAccessContext,
  ) {
    await this.change(projectId, taskId, commentId, version, access, (_current, now) => ({
      $set: { deletedAt: now, deletedBy: access.userId, updatedAt: now },
      $inc: { version: 1 },
    }));
  }

  private change(
    projectId: string,
    taskId: string,
    commentId: string,
    version: number,
    access: ProjectAccessContext,
    fields: (comment: TaskComment, now: Date) => UpdateFilter<TaskComment> | null,
  ) {
    this.assertWriter(access);
    if (!ObjectId.isValid(commentId)) throw new NotFoundException('Comment was not found on this task');
    return this.store.transaction(projectId, async (session) => {
      const task = await this.store.get(projectId, taskId, session);
      const filter = { ...this.taskScope(task), _id: new ObjectId(commentId), deletedAt: null };
      const comment = await this.comments.findOne(filter, { session });
      if (!comment) throw new NotFoundException('Comment was not found on this task');
      if (comment.authorId !== access.userId) {
        throw new ForbiddenException('Only the author can change this comment');
      }
      if (comment.version !== version) {
        throw new ConflictException({
          code: 'COMMENT_VERSION_CONFLICT',
          message: 'The comment has changed. Reload it and retry.',
          currentVersion: comment.version,
        });
      }
      const update = fields(comment, new Date());
      if (!update) return comment;
      const updated = await this.comments.findOneAndUpdate(
        { ...filter, authorId: access.userId, version },
        update,
        { session, returnDocument: 'after' },
      );
      if (!updated) throw new ConflictException('The comment changed while saving');
      return updated;
    });
  }

  private assertWriter(access: ProjectAccessContext) {
    if (!canWrite(access.role)) throw new ForbiddenException('Viewers cannot change comments');
  }

  private taskScope(task: TaskRecord) {
    return { projectId: idToString(task.projectId), taskId: idToString(task._id) };
  }

  private toResponse({ _id, deletedAt, deletedBy, ...comment }: TaskComment) {
    return { id: _id.toHexString(), ...comment };
  }
}
