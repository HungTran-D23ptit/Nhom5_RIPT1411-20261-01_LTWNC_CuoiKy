import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ClientSession, Document, Filter } from 'mongodb';
import { WorkspaceClient } from '../../common/clients/workspace.client';
import { canonicalId, idFilter, idToString, projectIdFilter } from '../../common/utils/id-filter';
import { escapeRegex, resolvePage, toPage } from '../../common/utils/pagination';
import { KanbanStore } from '../kanban/kanban.store';
import { calendarDay, taskDay } from './task-dates';
import { MyTasksDto, TaskCalendarDto, TaskFilterDto, TaskListField } from './task.dto';
import {
  LEGACY_TASK_STATUSES,
  TASK_STATUS_GROUPS,
  taskAssignees,
  TaskPriority,
  TaskRecord,
  taskStatus,
  taskStatusFilter,
  taskVersion,
} from './task.model';
import { TASK_ROW_FIELDS, toTaskRow } from './task-row';
import { TaskStore } from './task-store.service';

type ListRow = TaskRecord & { groupKey?: string | null; noDue?: number };
type TaskPage = { items: ListRow[]; count: { total: number }[] };

const TASK_CODE_ORDER = { code: 1, _id: 1 } as const;
const PRIORITY_ORDER = ['NONE', 'LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const SORT_KEY: Record<TaskListField, string> = {
  dueDate: 'dueDate',
  priority: 'priorityRank',
  status: 'statusRank',
  assignee: 'primaryAssignee',
};
const GROUP_KEY: Record<TaskListField, string> = {
  dueDate: 'dueDay',
  priority: 'effectivePriority',
  status: 'effectiveStatus',
  assignee: 'primaryAssignee',
};

const NORMALIZED_STATUS = {
  $let: {
    vars: { status: { $toUpper: { $ifNull: ['$status', ''] } } },
    in: {
      $switch: {
        branches: TASK_STATUS_GROUPS.filter((status) => LEGACY_TASK_STATUSES[status].length)
          .map((status) => ({
            case: { $in: ['$$status', LEGACY_TASK_STATUSES[status]] },
            then: status,
          })),
        default: '$$status',
      },
    },
  },
};

function assigneeScope(ids: string[]): Filter<TaskRecord> {
  const values = [...new Set(ids)].flatMap((id) => idFilter(id).$in);
  return { $or: [{ assigneeId: { $in: values } }, { assigneeIds: { $in: values } }] };
}

function listFilter(projectId: string, query: TaskFilterDto): Filter<TaskRecord> {
  const filter: Filter<TaskRecord> = { projectId: projectIdFilter(projectId), deletedAt: null };
  const clauses: Filter<TaskRecord>[] = [];
  if (query.q) {
    const term = new RegExp(escapeRegex(query.q), 'i');
    clauses.push({ $or: [{ code: term }, { title: term }] });
  }
  if (query.assigneeId?.length) clauses.push(assigneeScope(query.assigneeId));
  if (query.labelId?.length) filter.labelIds = { $in: query.labelId.map(canonicalId) };
  if (query.status?.length) {
    filter.status = { $in: query.status.flatMap((status) => taskStatusFilter(status, query.view === 'list')) };
  }
  if (query.dueFrom !== undefined || query.dueTo !== undefined) {
    const from = query.dueFrom === undefined ? null : taskDay(query.dueFrom, 'dueFrom');
    const to = query.dueTo === undefined ? null : taskDay(query.dueTo, 'dueTo', true);
    if (from && to && from > to) throw new BadRequestException('dueTo must be on or after dueFrom');
    filter.dueDate = { $type: 'date', ...(from && { $gte: from }), ...(to && { $lte: to }) };
  }
  if (clauses.length) filter.$and = clauses;
  return filter;
}

function listOrdering(query: TaskFilterDto, groupBy: TaskListField | undefined): Document[] {
  const sortBy = query.sortBy ?? 'dueDate';
  const fields = new Set([sortBy, groupBy]);
  const keys: Document = { noDue: { $cond: [{ $eq: [{ $type: '$dueDate' }, 'date'] }, 0, 1] } };
  if (fields.has('priority')) keys.effectivePriority = { $ifNull: ['$priority', TaskPriority.MEDIUM] };
  if (fields.has('status')) keys.effectiveStatus = NORMALIZED_STATUS;
  if (groupBy === 'dueDate') {
    keys.dueDay = {
      $cond: [
        { $eq: [{ $type: '$dueDate' }, 'date'] },
        { $dateToString: { format: '%Y-%m-%d', date: '$dueDate', timezone: 'Asia/Ho_Chi_Minh' } },
        null,
      ],
    };
  }
  if (fields.has('assignee')) {
    keys.primaryAssignee = {
      $ifNull: [
        { $toString: { $ifNull: ['$assigneeId', null] } },
        {
          $reduce: {
            input: { $ifNull: ['$assigneeIds', []] },
            initialValue: null,
            in: {
              $let: {
                vars: { id: { $toString: '$$this' } },
                in: { $cond: [
                  { $or: [{ $eq: ['$$value', null] }, { $lt: ['$$id', '$$value'] }] },
                  '$$id',
                  '$$value',
                ] },
              },
            },
          },
        },
      ],
    };
  }
  const ranks: Document = {};
  if (fields.has('priority')) ranks.priorityRank = { $indexOfArray: [PRIORITY_ORDER, '$effectivePriority'] };
  if (fields.has('status')) ranks.statusRank = { $indexOfArray: [TASK_STATUS_GROUPS, '$effectiveStatus'] };
  if (groupBy) ranks.groupKey = `$${GROUP_KEY[groupBy]}`;
  const sort: Record<string, 1 | -1> = { noDue: 1 };
  if (groupBy) {
    if (groupBy !== 'dueDate') sort[SORT_KEY[groupBy]] = 1;
    sort.groupKey = 1;
  }
  sort[SORT_KEY[sortBy]] ??= query.sortDir === 'desc' ? -1 : 1;
  return [
    { $set: keys },
    ...(Object.keys(ranks).length ? [{ $set: ranks }] : []),
    { $sort: { ...sort, ...TASK_CODE_ORDER } },
  ];
}

function pageGroups(items: ListRow[]) {
  const groups: { key: string | null; hasDueDate: boolean; offset: number; count: number }[] = [];
  for (const [offset, item] of items.entries()) {
    const key = item.groupKey ?? null;
    const hasDueDate = item.noDue === 0;
    const last = groups.at(-1);
    if (last?.key === key && last.hasDueDate === hasDueDate) {
      last.count++;
    } else {
      groups.push({ key, hasDueDate, offset, count: 1 });
    }
  }
  return groups;
}

@Injectable()
export class TaskQueryService {
  constructor(
    private readonly store: TaskStore,
    private readonly kanban: KanbanStore,
    private readonly workspace: WorkspaceClient,
  ) {}

  async list(projectId: string, query: TaskFilterDto) {
    const filter = listFilter(projectId, query);
    const page = resolvePage(query);
    if (query.view !== 'list') {
      const result = await this.readPage([{ $match: filter }], page, [{ $sort: TASK_CODE_ORDER }]);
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

    const groupBy = query.groupBy === 'none' ? undefined : query.groupBy;
    return this.store.snapshot(async (session) => {
      const result = await this.readPage([{ $match: filter }], page, listOrdering(query, groupBy), session);
      const board = await this.kanban.getBoard(projectId, session);
      return {
        ...toPage(result.items, result.count[0]?.total ?? 0, page, (task) => toTaskRow(task, board)),
        ...(groupBy ? { groups: pageGroups(result.items) } : {}),
      };
    });
  }

  async calendar(projectId: string, query: TaskCalendarDto) {
    const from = taskDay(query.from, 'from');
    const to = taskDay(query.to, 'to', true);
    if (from > to) throw new BadRequestException('to must be on or after from');
    const page = resolvePage(query);
    return this.store.snapshot(async (session) => {
      const result = await this.readPage([
        { $match: { projectId: projectIdFilter(projectId), deletedAt: null, dueDate: { $gte: from, $type: 'date' } } },
        { $set: { calendarStart: { $ifNull: ['$startDate', '$dueDate'] } } },
        { $match: { calendarStart: { $lte: to } } },
      ], page, [{ $sort: { calendarStart: 1, _id: 1 } }], session);
      const board = await this.kanban.getBoard(projectId, session);
      return toPage(result.items, result.count[0]?.total ?? 0, page, (task) => ({
        ...toTaskRow(task, board),
        startDate: calendarDay(task.startDate ?? task.dueDate),
        dueDate: calendarDay(task.dueDate),
      }));
    });
  }

  async myTasks(query: MyTasksDto, authorization?: string) {
    if (!authorization) throw new UnauthorizedException('A bearer access token is required');
    const { userId, projectIds } = await this.workspace.getMyProjects(query.workspaceId, authorization);
    const page = resolvePage(query);
    if (!projectIds.length) return toPage([], 0, page, toTaskRow);
    const filter = {
      projectId: { $in: projectIds.flatMap((id) => projectIdFilter(id).$in) },
      deletedAt: null,
      ...assigneeScope([userId]),
    };
    return this.store.snapshot(async (session) => {
      const result = await this.readPage([{ $match: filter }], page, [{ $sort: TASK_CODE_ORDER }], session);
      const boards = await this.kanban.boardsFor(result.items.map((item) => idToString(item.projectId)), session);
      return toPage(result.items, result.count[0]?.total ?? 0, page, (task) =>
        toTaskRow(task, boards.get(canonicalId(idToString(task.projectId)))),
      );
    });
  }

  private async readPage(
    match: Document[], page: ReturnType<typeof resolvePage>, ordering: Document[], session?: ClientSession,
  ): Promise<TaskPage> {
    const [result] = await this.store.tasks.aggregate<TaskPage>([
      ...match,
      { $project: { ...TASK_ROW_FIELDS, calendarStart: 1 } },
      ...ordering,
      { $facet: {
        items: [{ $skip: page.skip }, { $limit: page.limit },
          { $project: { ...TASK_ROW_FIELDS, groupKey: 1, noDue: 1 } }],
        count: [{ $count: 'total' }],
      } },
    ], { session, allowDiskUse: true }).toArray();
    return result ?? { items: [], count: [] };
  }
}
