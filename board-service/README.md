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
    requirements-evidence/    #47–51 requirements, evidence, Owner review
    task-results/             #52–53 result submission, review and history
    documents/                #54–56 project document library
    object-lookup/            internal existence check used by notifications
```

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

Submitting moves the task to `REVIEW`; approving moves it to `DONE`, requesting
changes moves it back to `IN_PROGRESS`. If the task update fails, the result
write is compensated (deleted or reverted to `PENDING`).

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

## Workspace integration contract

The service checks current membership on every project request. Workspace is
expected to expose:

- `GET /projects/:projectId/members/me`, authenticated with the forwarded
  Bearer token, returning `{ "userId": "...", "role": "OWNER" }`,
  `"MEMBER"`, or `"VIEWER"` (a standard `{ "data": { ... } }` envelope is
  also accepted). The returned user ID must match the identity injected by the
  gateway.
- `GET /projects/:projectId/policies/evidence` returning
  `{ "mode": "OPTIONAL" | "BEFORE_APPROVAL" | "SUPPLEMENT_AFTER_APPROVAL",
  "supplementDeadlineHours": 72 }`. The deadline is required for the
  supplementary-after-approval policy.

Both calls forward the user's Bearer token, use a timeout, retry transient
failures once, and fail closed if Workspace is unavailable (`503`, or `504` on
timeout). Until Workspace implements these endpoints, project routes return
`403`.

## Tests

`npm test` builds the service and runs `node:test` suites in `test/unit`.
