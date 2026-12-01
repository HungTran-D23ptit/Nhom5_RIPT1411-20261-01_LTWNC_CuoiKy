# Activity Service

Project activity log (#57) and notification center (#58). Public routes are
reached through the gateway under `/api/activities` and `/api/notifications`.
Swagger runs at `/docs`, and the exported contract is in `openapi.json`.

## Source layout

```
src/
  common/                     global CommonModule
    access/                   ProjectRole, AuthenticatedUser, type guards
    clients/                  WorkspaceClient (current membership),
                              WorkClient (does the notification target exist?)
    decorators/               @CurrentUser
    filters/                  HttpExceptionFilter: unified error body
    guards/                   AuthenticatedUserGuard, ProjectMembershipGuard,
                              InternalServiceGuard (x-internal-token)
    http/                     withRetry + timeout/503/504 mapping
    interceptors/             ResponseTimeInterceptor (x-response-time + log)
    interfaces/               event, metadata and pagination types
    utils/                    pagination helpers
  modules/
    activities/               append-only project activity log
    notifications/            per-user inbox
test/
  unit/                       node:test suites (run with npm test)
  smoke/                      checks against a running docker-compose stack
```

## Activity log (#57)

| Method | Route | Access |
|---|---|---|
| `GET` | `/activities/projects/:projectId` | Project member |
| `GET` | `/activities/projects/:projectId/:activityId` | Project member |
| `POST` | `/internal/activities` | Internal services only |

Events come from Workspace, Work and Assessment through
`POST /internal/activities`; there is no public write, edit or delete route.
The `activities` collection is append-only: every field is `immutable`, and
update, replace and delete queries are rejected by schema hooks. Ingestion is
idempotent by `eventId` (`201` when stored, `200` for a redelivery), which
makes the Work outbox retries safe.

The list is newest first and filters by `action`, `source`, `entityType`,
`entityId`, `actorId`, `from`, `to`, with `page` and `limit` (max 100).

Work Overview calls `GET /api/activities/projects/:projectId?page=1&limit=10`
through the gateway. Both list and detail verify the current membership and the
existence of the project through Workspace on every request. The feed orders by
`occurredAt` and then `_id`, both descending, so delayed events are placed
by the time they happened.

## Notifications (#58)

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/notifications` | My notifications, newest first; `projectId`, `unread`, `type`, paging |
| `GET` | `/notifications/unread-count` | Unread count, optionally per project |
| `PATCH` | `/notifications/:notificationId/read` | Mark one as read |
| `PATCH` | `/notifications/read-all` | Mark all (or one project) as read |
| `POST` | `/notifications/:notificationId/open` | Re-check access and return the target |
| `POST` | `/internal/notifications` | Internal services only |

Notifications are created from the `notification` part of an activity event,
or directly through `/internal/notifications`. They are unique per
`(sourceEventId, recipientId)` and the actor is never notified of their own
action. Opening a notification checks the user's current membership with
Workspace (`403` if removed) and asks Work whether the task, result,
requirement, evidence or document still exists (`410 Gone` if deleted).

## Configuration

See `.env.example`. `INTERNAL_SERVICE_TOKEN` must match board-service; when it
is empty, every internal call is refused.
