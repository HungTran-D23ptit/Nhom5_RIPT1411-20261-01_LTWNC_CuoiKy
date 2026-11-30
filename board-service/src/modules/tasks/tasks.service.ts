import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ClientSession, Filter, ObjectId } from 'mongodb';
import {
  canWrite,
  ProjectAccessContext,
  ProjectRole,
} from '../../common/access/project-access.types';
import { WorkspaceClient } from '../../common/clients/workspace.client';
import { canonicalId, idFilter, idToString } from '../../common/utils/id-filter';
import { escapeRegex, resolvePage, toPage } from '../../common/utils/pagination';
import { assertDateOrder, calendarDay, taskDay } from './task-dates';
import {
  assertEditableTaskState,
  assertTaskEditor,
  assertTaskWriter,
} from './task-permissions';
import {
  AssignTaskDto,
  CreateTaskDto,
  ReopenTaskDto,
  TaskCalendarDto,
  TaskFilterDto,
  TaskPageDto,
  UpdateTaskDto,
} from './task.dto';
import {
  isDoneStatus,
  taskAssignees,
  taskDependencies,
  TaskPriority,
  TaskRecord,
  taskStatus,
  taskVersion,
} from './task.model';
import { TaskStore } from './task-store.service';

@Injectable()
export class TasksService {
  constructor(
    private readonly store: TaskStore,
    private readonly workspace: WorkspaceClient,
  ) {}

  async create(
    projectId: string,
    dto: CreateTaskDto,
    access: ProjectAccessContext,
  ) {
    assertTaskWriter(access);
    const startDate = taskDay(dto.startDate, 'startDate');
    const dueDate = taskDay(dto.dueDate, 'dueDate', true);
    assertDateOrder(startDate, dueDate);
    const now = new Date();
    const task = {
      _id: new ObjectId(),
      projectId,
      code: await this.store.nextCode(),
      title: dto.title,
      description: dto.description ?? '',
      priority: dto.priority ?? TaskPriority.MEDIUM,
      status: 'TODO',
      startDate,
      dueDate,
      assigneeId: null,
      assignedAt: null,
      dependsOnTaskIds: [],
      version: 1,
      createdBy: access.userId,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      deletedAt: null,
    };
    await this.store.transaction(projectId, async (session) => {
      await this.store.tasks.insertOne(task, { session });
      const fields = {
        code: task.code,
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: task.status,
        startDate,
        dueDate,
        createdBy: task.createdBy,
      };
      const changes = Object.fromEntries(
        Object.entries(fields).map(([key, after]) => [
          key,
          { before: null, after },
        ]),
      );
      await this.store.record(
        task,
        'CREATED',
        access.userId,
        now,
        changes,
        session,
      );
    });
    return this.toResponse(task, []);
  }

  async detail(projectId: string, taskId: string) {
    const task = await this.store.get(projectId, taskId);
    return this.toResponse(task, await this.store.blockedBy(projectId, task));
  }

  async update(
    projectId: string,
    taskId: string,
    dto: UpdateTaskDto,
    access: ProjectAccessContext,
  ) {
    assertTaskWriter(access);
    return this.store.transaction(projectId, async (session) => {
      const task = await this.store.get(projectId, taskId, session);
      this.store.assertVersion(task, dto.version);
      assertTaskEditor(task, access);
      if (
        access.role === ProjectRole.MEMBER &&
        (dto.priority !== undefined || dto.startDate !== undefined)
      ) {
        throw new ForbiddenException(
          'Members can only edit the title and description of tasks they own or created unassigned',
        );
      }
      const fields: Partial<TaskRecord> = {};
      if (dto.title !== undefined) fields.title = dto.title;
      if (
        dto.description !== undefined &&
        dto.description !== (task.description ?? '')
      )
        fields.description = dto.description;
      if (
        dto.priority !== undefined &&
        dto.priority !== (task.priority ?? TaskPriority.MEDIUM)
      )
        fields.priority = dto.priority;
      if (dto.startDate !== undefined) {
        fields.startDate = taskDay(dto.startDate, 'startDate');
        assertDateOrder(fields.startDate, task.dueDate);
        if (dto.startDate === calendarDay(task.startDate))
          delete fields.startDate;
      }
      const updated = await this.store.change(
        projectId,
        task,
        { action: 'UPDATED', actorId: access.userId, fields },
        session,
      );
      return this.toResponse(
        updated,
        await this.store.blockedBy(projectId, updated, session),
      );
    });
  }

  async assign(
    projectId: string,
    taskId: string,
    dto: AssignTaskDto,
    access: ProjectAccessContext,
  ) {
    assertTaskWriter(access);
    this.assertAssignable(await this.store.get(projectId, taskId), dto, access);
    if (dto.assigneeId !== access.userId) {
      const role = await this.workspace.getAssigneeRole(
        projectId,
        dto.assigneeId,
        access.authorization,
      );
      if (!canWrite(role))
        throw new ForbiddenException('A Viewer cannot be assigned a task');
    }
    return this.store.transaction(projectId, async (session) => {
      const task = await this.store.get(projectId, taskId, session);
      this.assertAssignable(task, dto, access);
      const before = taskAssignees(task);
      if (this.isCurrentAssignee(task, dto.assigneeId)) {
        return this.toResponse(
          task,
          await this.store.blockedBy(projectId, task, session),
        );
      }
      const now = new Date();
      const updated = await this.store.change(
        projectId,
        task,
        {
          action: before.length ? 'REASSIGNED' : 'ASSIGNED',
          actorId: access.userId,
          occurredAt: now,
          reason: dto.reason || null,
          fields: { assigneeId: dto.assigneeId, assignedAt: now },
          references: { assignees: { before, after: [dto.assigneeId] } },
          removeLegacyAssignees: true,
        },
        session,
      );
      return this.toResponse(
        updated,
        await this.store.blockedBy(projectId, updated, session),
      );
    });
  }

  async history(
    projectId: string,
    taskId: string,
    query: TaskPageDto,
    access: ProjectAccessContext,
  ) {
    const task = await this.store.get(
      projectId,
      taskId,
      undefined,
      access.role === ProjectRole.OWNER,
    );
    const page = resolvePage(query);
    const filter = {
      projectId: idToString(task.projectId),
      taskId: idToString(task._id),
      ...(access.role === ProjectRole.OWNER
        ? {}
        : { version: { $lte: taskVersion(task) } }),
    };
    const [entries, total] = await Promise.all([
      this.store.history
        .find(filter)
        .sort({ version: -1 })
        .skip(page.skip)
        .limit(page.limit)
        .toArray(),
      this.store.history.countDocuments(filter),
    ]);
    return toPage(entries, total, page, ({ _id, ...entry }) => entry);
  }

  async list(projectId: string, query: TaskFilterDto) {
    const filter: Filter<TaskRecord> = { projectId: idFilter(projectId), deletedAt: null };
    const clauses: Filter<TaskRecord>[] = [];

    if (query.q) {
      const term = new RegExp(escapeRegex(query.q), 'i');
      clauses.push({ $or: [{ code: term }, { title: term }] });
    }
    if (query.assigneeId?.length) {
      const ids = [...new Set(query.assigneeId)].flatMap((id) => idFilter(id).$in);
      clauses.push({ $or: [{ assigneeId: { $in: ids } }, { assigneeIds: { $in: ids } }] });
    }
    if (query.labelId?.length) {
      filter.labelIds = { $in: query.labelId.map(canonicalId) };
    }
    if (query.status?.length) {
      const statuses = new Set<string>(query.status);
      if (statuses.has('DONE')) statuses.add('COMPLETED');
      if (statuses.has('TODO')) statuses.add('');
      filter.status = {
        $in: [
          ...Array.from(statuses, (status) => new RegExp(`^${status}$`, 'i')),
          ...(statuses.has('TODO') ? [null] : []),
        ],
      };
    }
    if (query.dueFrom !== undefined || query.dueTo !== undefined) {
      const from = query.dueFrom === undefined ? null : taskDay(query.dueFrom, 'dueFrom');
      const to = query.dueTo === undefined ? null : taskDay(query.dueTo, 'dueTo', true);
      if (from && to && from > to) {
        throw new BadRequestException('dueTo must be on or after dueFrom');
      }
      filter.dueDate = { $type: 'date', ...(from && { $gte: from }), ...(to && { $lte: to }) };
    }
    if (clauses.length) filter.$and = clauses;

    const page = resolvePage(query);
    const [result] = await this.store.tasks
      .aggregate<{ items: TaskRecord[]; count: { total: number }[] }>([
        { $match: filter },
        { $sort: { code: 1, _id: 1 } },
        {
          $project: {
            code: 1,
            title: 1,
            status: 1,
            assigneeId: 1,
            assigneeIds: 1,
            labelIds: 1,
            dueDate: 1,
            version: 1,
          },
        },
        {
          $facet: {
            items: [{ $skip: page.skip }, { $limit: page.limit }],
            count: [{ $count: 'total' }],
          },
        },
      ])
      .toArray();
    return toPage(result.items, result.count[0]?.total ?? 0, page, (task) => ({
      id: idToString(task._id),
      code: task.code ?? null,
      title: task.title ?? null,
      status: taskStatus(task.status),
      assigneeId: task.assigneeId ? idToString(task.assigneeId) : null,
      assigneeIds: taskAssignees(task),
      labelIds: task.labelIds ?? [],
      dueDate: task.dueDate ?? null,
      version: taskVersion(task),
    }));
  }

  async calendar(projectId: string, query: TaskCalendarDto) {
    const from = taskDay(query.from, 'from');
    const to = taskDay(query.to, 'to', true);
    if (from > to) throw new BadRequestException('to must be on or after from');
    const page = resolvePage(query);
    const [result] = await this.store.tasks
      .aggregate<{ items: TaskRecord[]; count: { total: number }[] }>([
        {
          $match: {
            projectId: idFilter(projectId),
            deletedAt: null,
            dueDate: { $gte: from, $type: 'date' },
          },
        },
        { $set: { calendarStart: { $ifNull: ['$startDate', '$dueDate'] } } },
        { $match: { calendarStart: { $lte: to } } },
        {
          $project: {
            projectId: 1,
            code: 1,
            title: 1,
            status: 1,
            priority: 1,
            assigneeId: 1,
            assigneeIds: 1,
            startDate: 1,
            dueDate: 1,
            calendarStart: 1,
            version: 1,
          },
        },
        {
          $facet: {
            items: [
              { $sort: { calendarStart: 1, _id: 1 } },
              { $skip: page.skip },
              { $limit: page.limit },
            ],
            count: [{ $count: 'total' }],
          },
        },
      ])
      .toArray();
    return toPage(
      result?.items ?? [],
      result?.count[0]?.total ?? 0,
      page,
      (task) => ({
        id: idToString(task._id),
        projectId: idToString(task.projectId),
        code: task.code ?? null,
        title: task.title ?? null,
        status: taskStatus(task.status),
        priority: task.priority ?? TaskPriority.MEDIUM,
        assigneeId: task.assigneeId ? idToString(task.assigneeId) : null,
        assigneeIds: taskAssignees(task),
        startDate: calendarDay(task.startDate ?? task.dueDate),
        dueDate: calendarDay(task.dueDate),
        version: taskVersion(task),
      }),
    );
  }

  async remove(
    projectId: string,
    taskId: string,
    version: number,
    access: ProjectAccessContext,
  ): Promise<void> {
    this.assertOwner(access);
    await this.store.transaction(projectId, async (session) => {
      const task = await this.store.get(projectId, taskId, session);
      this.store.assertVersion(task, version);
      const project = idFilter(projectId);
      const target = idFilter(idToString(task._id));
      const reference = { projectId: project, taskId: target };
      const dependencies = await this.dependents(
        projectId,
        [idToString(task._id)],
        session,
      );
      const requirements = await this.store.database
        .collection('requirements')
        .countDocuments(
          {
            projectId: project,
            deletedAt: null,
            $or: [{ taskId: target }, { taskIds: target }],
          },
          { session },
        );
      const links = await this.store.database
        .collection('requirement_evidence_links')
        .countDocuments({ ...reference, deletedAt: null }, { session });
      const evidence = await this.store.database
        .collection('evidences')
        .countDocuments(reference, { session });
      const results = await this.store.database
        .collection('task_results')
        .countDocuments(reference, { session });
      const reports = await this.store.reports.countDocuments(
        {
          projectId: project,
          'snapshot.tasks.id': target,
          'snapshot.dataSource': { $ne: 'DEVELOPMENT_FIXTURE' },
        },
        { session },
      );

      const blockers = [
        {
          type: 'DEPENDENT_TASKS',
          count: dependencies.length,
          taskIds: dependencies.map((item) => idToString(item._id)),
        },
        {
          type: 'REQUIREMENTS',
          count:
            requirements +
            links +
            new Set(
              [task.requirementId, ...(task.requirementIds ?? [])]
                .filter(Boolean)
                .map(idToString),
            ).size,
        },
        { type: 'EVIDENCE', count: evidence },
        { type: 'TASK_RESULTS', count: results },
        { type: 'REPORTS', count: reports },
      ].filter(({ count }) => count > 0);
      if (blockers.length)
        throw new ConflictException({
          code: 'TASK_DELETE_BLOCKED',
          message: 'The task has references that prevent deletion',
          blockers,
        });
      await this.store.change(
        projectId,
        task,
        {
          action: 'DELETED',
          actorId: access.userId,
          fields: { deletedAt: new Date(), deletedBy: access.userId },
        },
        session,
      );
    });
  }

  async reopen(
    projectId: string,
    taskId: string,
    dto: ReopenTaskDto,
    access: ProjectAccessContext,
  ) {
    this.assertOwner(access);
    return this.store.transaction(projectId, async (session) => {
      const task = await this.store.get(projectId, taskId, session);
      this.store.assertVersion(task, dto.version);
      if (!isDoneStatus(task.status))
        throw new ConflictException({
          code: 'TASK_REOPEN_BLOCKED',
          message: 'Only completed tasks can be reopened',
        });
      const blockedByTaskIds = await this.store.blockedBy(
        projectId,
        task,
        session,
      );
      if (blockedByTaskIds.length)
        throw new ConflictException({
          code: 'TASK_REOPEN_BLOCKED',
          message: 'All prerequisites must be completed first',
          blockedByTaskIds,
        });
      const direct = await this.dependents(
        projectId,
        [idToString(task._id)],
        session,
      );
      const visited = new Set([idToString(task._id)]);
      const completedDependentTaskIds: string[] = [];
      let next = direct;
      while (next.length) {
        const ids: string[] = [];
        for (const dependent of next) {
          const id = idToString(dependent._id);
          if (visited.has(id)) continue;
          visited.add(id);
          ids.push(id);
          if (isDoneStatus(dependent.status))
            completedDependentTaskIds.push(id);
        }
        next = ids.length ? await this.dependents(projectId, ids, session) : [];
      }
      if (completedDependentTaskIds.length)
        throw new ConflictException({
          code: 'TASK_REOPEN_BLOCKED',
          message: 'Reopen completed dependent tasks first',
          completedDependentTaskIds,
        });
      const updated = await this.store.change(
        projectId,
        task,
        {
          action: 'REOPENED',
          actorId: access.userId,
          reason: dto.reason,
          fields: {
            status: 'IN_PROGRESS',
            completedAt: null,
            approvedAt: null,
            approvedBy: null,
            completedByUserId: null,
          },
        },
        session,
      );
      return {
        ...this.toResponse(updated, []),
        affectedTaskIds: direct.map((item) => idToString(item._id)),
      };
    });
  }

  private dependents(projectId: string, ids: string[], session: ClientSession) {
    return this.store.tasks
      .find(
        {
          projectId: idFilter(projectId),
          deletedAt: null,
          dependsOnTaskIds: { $in: ids.flatMap((id) => idFilter(id).$in) },
        },
        { projection: { _id: 1, status: 1 }, session },
      )
      .sort({ _id: 1 })
      .toArray();
  }

  private assertAssignable(
    task: TaskRecord,
    dto: AssignTaskDto,
    access: ProjectAccessContext,
  ): void {
    this.store.assertVersion(task, dto.version);
    assertEditableTaskState(task);
    if (
      access.role === ProjectRole.MEMBER &&
      (access.userId !== dto.assigneeId ||
        idToString(task.createdBy) !== access.userId ||
        (taskAssignees(task).length &&
          !this.isCurrentAssignee(task, dto.assigneeId)))
    ) {
      throw new ForbiddenException(
        'Members can only claim an unassigned task they created',
      );
    }
  }

  private isCurrentAssignee(task: TaskRecord, userId: string): boolean {
    return task.assigneeId === userId && task.assigneeIds === undefined;
  }

  private assertOwner(access: ProjectAccessContext): void {
    if (access.role !== ProjectRole.OWNER)
      throw new ForbiddenException(
        'Only a project Owner can perform this action',
      );
  }

  private toResponse(task: TaskRecord, blockedByTaskIds: string[]) {
    return {
      id: idToString(task._id),
      projectId: idToString(task.projectId),
      code: task.code ?? null,
      title: task.title ?? null,
      description: task.description ?? '',
      priority: task.priority ?? TaskPriority.MEDIUM,
      status: taskStatus(task.status),
      version: taskVersion(task),
      assigneeId: task.assigneeId ? idToString(task.assigneeId) : null,
      assigneeIds: taskAssignees(task),
      labelIds: task.labelIds ?? [],
      assignedAt: task.assignedAt ?? null,
      startDate: task.startDate ?? null,
      dueDate: task.dueDate ?? null,
      dependsOnTaskIds: taskDependencies(task),
      blockedByTaskIds,
      createdBy: task.createdBy ? idToString(task.createdBy) : null,
      createdAt: task.createdAt ?? null,
      updatedAt: task.updatedAt ?? null,
      completedAt: task.completedAt ?? null,
      approvedAt: task.approvedAt ?? null,
      approvedBy: task.approvedBy ?? null,
      completedByUserId: task.completedByUserId ?? null,
    };
  }
}
