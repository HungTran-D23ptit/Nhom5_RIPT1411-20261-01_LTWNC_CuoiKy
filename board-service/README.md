# Board Service (Work)

The Work API is available through the gateway under `/api/work`. Swagger runs
at `/docs`, and the exported contract is in `openapi.json`.

## Source layout

```
src/
  common/                     shared by every Work module (global CommonModule)
    access/                   ProjectRole, ProjectAccessContext, type guards
    clients/                  WorkspaceClient (membership, evidence policy),
                              ActivityClient (sends events to activity-service)
    decorators/               @ProjectAccess, @ProjectRoles, @LogActivity
    filters/                  HttpExceptionFilter: one error format for all routes
    guards/                   ProjectMembershipGuard, InternalServiceGuard
    http/                     withRetry + timeout/503/504 mapping
    interceptors/             ActivityLogInterceptor: writes the activity log
    interfaces/               activity event and API response types
    schemas/                  activity_outbox (undelivered events)
    services/                 ActivityPublisherService (publish + outbox retry)
    storage/                  FileStorageService, MIME whitelist, upload interceptor
    utils/                    pagination, id filters
  modules/
    tasks/                    task CRUD, filters, checklist, calendar and history
    kanban/                   project columns, card pagination and placement
    labels/                   project label catalog and task label selection
    comments/                 task discussion and author-owned changes
    requirements-evidence/    #47–51 requirements, evidence, Owner review
    task-results/             #52–53 result submission, review and history
    documents/                #54–56 project document library
    object-lookup/            internal existence check used by notifications
```

## Tasks and task history

All routes below use the gateway prefix `/api/work/projects/:projectId`.

| Method | Route | Body or query |
|---|---|---|
| GET | `/tasks` | `q`, `assigneeId`, `labelId`, `status`, `dueFrom`, `dueTo`, `page`, `limit` |
| POST | `/tasks` | `title`, `startDate`, `dueDate`, optional `assigneeId`, `description` and `priority` |
| GET | `/tasks/:taskId` | Returns `version`, `labelIds` and `blockedByTaskIds` |
| PATCH | `/tasks/:taskId` | `version` and allowed fields |
| GET | `/task-calendar` | `from`, `to`, optional `page` and `limit` |
| GET | `/tasks/:taskId/history` | Optional `page` and `limit` |
| PATCH | `/tasks/:taskId/assignee` | `version`, `assigneeId`, optional `reason` |
| DELETE | `/tasks/:taskId` | `?version=1`, returns 204 |
| POST | `/tasks/:taskId/reopen` | `version`, nonblank `reason` |

Create a task with dates in `YYYY-MM-DD`. The calendar includes both ends of
the interval in Vietnam time and returns date-only values. Detail returns
timestamps. Use the task's `id` in URLs and its `code` for display. Task codes
are globally unique. The counter can have gaps when creates abort.

Every new task has one assignee. The assignee defaults to the creator.
Owner can set `assigneeId` to any active Owner or Member. Member can create
tasks assigned to themselves. Viewer can read active tasks, the calendar and
history. For a `TODO` or `IN_PROGRESS` task, Owner can edit title, description,
priority and start date and change the assignee. Member can edit the title and
description of tasks they are assigned to or legacy unassigned tasks they
created. A Member can claim a legacy unassigned task they created. After
creation, an Owner-approved extension changes the due date.

Task mutation endpoints for existing tasks require the current
version. A stale request returns `409 TASK_VERSION_CONFLICT` with
`currentVersion`. History lists new versions first and includes actor,
timestamp, reason and before/after values. Owner can read history after soft
deletion. The history API is read-only.

Owner can delete a task once its dependency, requirement, evidence, result
and report references are clear. To reopen a completed task, all direct
prerequisites must be active and completed, and no downstream task may be
completed. Reopen returns `affectedTaskIds` for direct dependents. A task in
review keeps its pending result and approval is blocked while a prerequisite
is open. [Full Work Task contract](../kế_hoạch_work_task_api.md)

## Kanban, List, Timeline and My Tasks

Kanban, List, Timeline and My Tasks read the same MongoDB `tasks` collection.
Project routes check membership in Workspace. My Tasks uses the verified
session and current project memberships.

| Method | Gateway route | Body or query |
|---|---|---|
| GET | `/api/work/projects/:projectId/kanban` | `cardsPerColumn`, defaults to 30 |
| GET | `/api/work/projects/:projectId/kanban/columns/:columnId/tasks` | `cursor` from the previous response, optional `limit` |
| POST | `/api/work/projects/:projectId/kanban/columns` | `name`, `statusGroup`, `boardVersion` |
| PATCH | `/api/work/projects/:projectId/kanban/columns/:columnId` | `name`, `boardVersion` |
| PUT | `/api/work/projects/:projectId/kanban/columns/order` | `columnIds` in the desired order, `boardVersion` |
| DELETE | `/api/work/projects/:projectId/kanban/columns/:columnId` | Query `boardVersion`, returns `204` |
| PATCH | `/api/work/projects/:projectId/tasks/:taskId/placement` | `version`, `targetColumnId`, `beforeTaskId` |
| GET | `/api/work/projects/:projectId/tasks?view=list` | Existing filters plus `sortBy`, `sortDir`, `groupBy`, `page` and `limit` |
| GET | `/api/work/projects/:projectId/task-calendar` | `from`, `to`, `page` and `limit` |
| GET | `/api/work/my-tasks` | Optional `workspaceId`, My Tasks filters, `page` and `limit` |
| GET | `/api/work/projects/:projectId/my-tasks` | My Tasks filters, `page` and `limit` |
| GET | `/api/work/projects/:projectId/timeline` | `view` with `anchor` or `from` with `to`, plus independent pagination |

Only Owners manage columns. A column name is editable and its workflow
group is fixed. Empty columns can be deleted while the group retains a
column. Kanban writes, task creation, submission, review and reopening
require an `ACTIVE` project. To append a card, send `beforeTaskId: null`.
To insert it earlier, send the ID of the card that should immediately follow.

The placement response is the updated card. When a move requires submission,
review or reopening, use the existing workflow endpoint with `placement`.
Submission and review return the updated card under `task`. A direct placement
conflict returns a `code` and, when applicable, `currentVersion` or
`blockedByTaskIds` so the client can restore the card and reload.

List supports sorting or grouping by `dueDate`, `priority`, `status` or
`assignee`. Dated rows precede undated rows in either sort direction.
Group offsets are zero-based within the returned page.
[Kanban and List API contract](../kế_hoạch_work_kanban_list_api.md)

My Tasks returns `items`, `meta` and `stats` for the authenticated user's
assignments. Optional filters are `q`, `status`, `priority`, `labelId`,
`dueFrom`, `dueTo` and `overdue`. Repeat a key for multiple statuses,
priorities or labels. The default `sortDir=asc` applies to the due date.
Undated tasks sort last in both directions, with ties broken by code and ID.
`meta.total` counts the filtered results. `stats` counts all My Tasks in the
selected scope and excludes Done tasks from `overdueTasks`.

Timeline uses each task's stored `startDate` and `dueDate` in the Vietnam
calendar. Use `view=week|month&anchor=YYYY-MM-DD` or send inclusive
`from` and `to` dates. `scheduled` contains tasks overlapping the range.
`unscheduled` contains project tasks with missing or reversed dates, with
each missing date returned as `null`. Use `page/limit` for the first group
and `unscheduledPage/unscheduledLimit` for the second. `dependsOnTaskIds`
includes current prerequisites in the same project, including those outside
the range. [My Tasks and Timeline API contract and Docker instructions](../kế_hoạch_work_my_tasks_timeline_api.md)

## Project alerts and progress

Board exposes the following GET routes under `/work/projects/:projectId`.
Use the `/api` prefix through Gateway. All three routes recheck Workspace membership
and verify that the project still exists.

| Route | Access and result |
| --- | --- |
| `/alerts` | Project members can read shared task alerts. Owners also see requirements without an active linked task. |
| `/progress` | Only Owners can read workload, task status totals, and completion rate for each current member. |
| `/progress/me` | Owners and Members can read the same metrics for their own assigned tasks. |

Alerts support `type`, `dueSoonDays` (1–30 calendar days starting today in
Vietnam, default 3), `page`, and `limit`. The response includes `counts` by
allowed type and a filtered page in `items` and `meta`. Blocked tasks can also
have a deadline alert. Team progress includes members with zero assigned tasks
and reports unassigned tasks separately.

Activity reads go through Activity Service. Board adds `TASK_CREATED`,
`TASK_ASSIGNED`, `TASK_REASSIGNED`, and `TASK_MOVED` to `activity_outbox`
in the same transaction as the task change and history. The outbox delivers
committed events to Activity on its next flush. [Work API contracts and Docker](../kế_hoạch_work_cảnh_báo_tổng_quan_tiến_độ_api.md)

## Checklist, labels, comments and filters

| Method | Route suffix | Body or query |
|---|---|---|
| GET, POST | `/tasks/:taskId/checklist` | POST takes `title` and the task `version` |
| PATCH, DELETE | `/tasks/:taskId/checklist/:itemId` | PATCH takes the task `version` and `title` or `completed`. DELETE takes query `version` |
| GET, POST | `/labels` | GET takes `page` and `limit`. POST takes `name` and optional `color` |
| PATCH, DELETE | `/labels/:labelId` | PATCH takes `name`, `color`, or both. DELETE returns 204 |
| PUT | `/tasks/:taskId/labels` | `labelIds` and task `version`. Send an empty array to clear the selection |
| GET, POST | `/tasks/:taskId/comments` | GET takes `page` and `limit`. POST takes `content` |
| PATCH, DELETE | `/tasks/:taskId/comments/:commentId` | PATCH takes `content` and comment `version`. DELETE takes query `version` and returns 204 |

Checklist and task label writes require task edit permission. Checklist
writes also require `ACTIVE` project status. Checklist responses contain
`items`, `progress` (`completed`, `total`, `percent`) and the task version.
The result submission and approval workflow controls task completion.

Only Owners manage the label catalog. Names are unique within each project
after normalization, and duplicate names return `409 LABEL_NAME_CONFLICT`.
Deleting a label removes it from active tasks in the same transaction and
records the changes in task history. Comments can be posted by Owners and
Members, and only the authenticated author can edit or delete their comment.

`GET /tasks` combines filter groups with AND. Repeat `assigneeId`, `labelId`
or `status` to match any value in that group. `dueFrom` and `dueTo` accept
inclusive dates in Vietnam time. Results are sorted by code and ID and
returned as `{ items, meta }`. [Full checklist, labels, comments and filters contract](../kế_hoạch_work_checklist_nhãn_bình_luận_lọc_task_api.md)

## Task results (#52–53)

| Method | Route | Access |
|---|---|---|
| `POST` | `/work/projects/:projectId/tasks/:taskId/results` | Owner, Member (assignee or Owner) |
| `GET` | `/work/projects/:projectId/tasks/:taskId/results` | Project member |
| `GET` | `/work/projects/:projectId/tasks/:taskId/results/:resultId` | Project member |
| `POST` | `/work/projects/:projectId/tasks/:taskId/results/:resultId/reviews` | Owner, not the submitter |

Each submission is a new immutable `task_results` document (`attempt` 1, 2, …)
that snapshots its evidence and the evidence policy in force. Only one
submission per task can be `PENDING`. Approval requires every dependency in
`dependsOnTaskIds` to be done and, under `BEFORE_APPROVAL`, all attached
evidence to be approved. `CHANGES_REQUESTED` requires a `reason`.

Submitting moves the task to `REVIEW`. Approving moves it to `DONE` and
records the submitter as `completedByUserId`. Requesting changes moves it to
`IN_PROGRESS`. The result write, task version and history event commit in one
MongoDB transaction. Each result captures the assignee and due date at
submission.

## Document library (#54–56)

| Method | Route | Access |
|---|---|---|
| `GET` | `/work/projects/:projectId/documents` | Project member |
| `POST` | `/work/projects/:projectId/documents` | Owner, Member; multipart `file` |
| `GET` | `/work/projects/:projectId/documents/:documentId` | Project member |
| `GET` | `/work/projects/:projectId/documents/:documentId/file` | Project member |
| `PATCH` | `/work/projects/:projectId/documents/:documentId` | Owner, or Member who uploaded it |
| `DELETE` | `/work/projects/:projectId/documents/:documentId` | Owner, or Member who uploaded it |
| `POST` | `/work/projects/:projectId/documents/:documentId/evidence` | Owner, Member |
| `GET` | `/work/projects/:projectId/documents/:documentId/evidence` | Project member |

The list accepts `q`, `mimeType`, `tag`, `uploadedBy`, `uploadedFrom`,
`uploadedTo`, `sortBy` (`createdAt`, `updatedAt`, `title`, `sizeBytes`),
`order`, `page` and `limit`. Files are streamed after the permission check;
there is no public URL. Replacing or deleting a document used by active
evidence returns `409`. Deletion is soft, and stored files are only removed
when no evidence ever referenced them.

## Activity log and notifications

Write handlers are annotated with `@LogActivity(...)`. The global
`ActivityLogInterceptor` builds the event after the handler succeeds and sends
it to `activity-service` (`POST /internal/activities`). If that service is down,
the event is kept in `activity_outbox` and retried with exponential backoff;
after 10 attempts it is marked `FAILED` (dead letter). The activity service
deduplicates by `eventId`, so retries are safe.

`GET /internal/projects/:projectId/objects/:objectType/:objectId` lets the
activity service check that a notification target still exists. Internal
routes require the `x-internal-token` header (`INTERNAL_SERVICE_TOKEN`) and are
not exposed by the gateway.

## Requirements and evidence routes (#47–51)

| Method | Route | Access |
|---|---|---|
| `POST` | `/work/projects/:projectId/requirements/:requirementId/evidence-links` | Owner, Member |
| `GET` | `/work/projects/:projectId/requirements/:requirementId/evidence-links` | Project member |
| `POST` | `/work/projects/:projectId/requirements/:requirementId/acceptance` | Owner |
| `GET` | `/work/projects/:projectId/evidence` | Project member |
| `POST` | `/work/projects/:projectId/evidence` | Owner, Member; multipart file |
| `POST` | `/work/projects/:projectId/evidence/link` | Owner, Member |
| `GET` | `/work/projects/:projectId/evidence/:evidenceId` | Project member |
| `GET` | `/work/projects/:projectId/evidence/:evidenceId/file` | Project member |
| `PATCH` | `/work/projects/:projectId/evidence/:evidenceId` | Creator, while editable |
| `POST` | `/work/projects/:projectId/evidence/:evidenceId/withdraw` | Creator, while submitted |
| `POST` | `/work/projects/:projectId/evidence/:evidenceId/replacements` | Creator of approved evidence |
| `POST` | `/work/projects/:projectId/evidence/:evidenceId/reviews` | Owner |

Evidence listing accepts combined `status`, `type`, `taskId`, `requirementId`,
`createdBy`, `createdFrom`, and `createdTo` filters, plus `page` and `limit`.
Results are newest-first and capped at 100 items per page.

## Configuration

See `.env.example`. Uploaded files live in `EVIDENCE_STORAGE_DIR` and
`DOCUMENT_STORAGE_DIR`; mount them on durable storage (docker-compose uses the
`work_uploads` volume). `INTERNAL_SERVICE_TOKEN` must match activity-service.
Task writes require a writable MongoDB replica set. In development, use the
`docker-compose.work.yml` override. Board and Analytics share the MongoDB
deployment and agree on `TASK_REPORTS_DB`. At startup Board indexes task
codes and fills missing legacy codes and versions.

## Workspace integration contract

The service checks current membership on every project request. Workspace is
expected to expose:

- `GET /projects/:projectId/members/me`, authenticated with the forwarded
  Bearer token, returning `{ "userId": "...", "role": "OWNER" }`,
  `"MEMBER"`, or `"VIEWER"` (a standard `{ "data": { ... } }` envelope is
  also accepted). The returned user ID must match the identity injected by the
  gateway.
- Checklist writes add `?includeProjectStatus=true` to the membership
  request. Workspace reads `projects.status` in its `MONGO_URI` database
  and returns `projectStatus` alongside membership. Board allows writes for
  `ACTIVE`, returns `409 PROJECT_NOT_ACTIVE` for an inactive project, and
  returns `404` when the project record is missing or deleted.
- `GET /projects/:projectId/policies/evidence` returning
  `{ "mode": "OPTIONAL" | "BEFORE_APPROVAL" | "SUPPLEMENT_AFTER_APPROVAL",
  "supplementDeadlineHours": 72 }`. The deadline is required for the
  supplementary-after-approval policy.
- `GET /projects/:projectId/members/by-user/:userId` returning the target
  member's current project role to an authenticated project Owner.

Calls forward the user's Bearer token, use a timeout, retry transient failures
once, and fail closed if Workspace is unavailable (`503`, or `504` on timeout).

## Tests

`npm test` builds the service and runs `node:test` suites in `test/unit`.
