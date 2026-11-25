# Board Service: Requirements and Evidence

The Work API is available through the gateway under `/api/work`.

## Module structure

The feature is split by responsibility under
`src/modules/requirements-evidence/services`:

- `evidence-query.service.ts` lists, filters, retrieves, and downloads evidence.
- `evidence-submission.service.ts` submits evidence and creates replacements.
- `evidence-lifecycle.service.ts` edits, withdraws, and reviews evidence.
- `requirement-evidence.service.ts` links requirements, tasks, and evidence,
  and records Owner acceptance.
- `evidence-record.service.ts` centralizes project-scoped record lookup,
  response mapping, and shared evidence checks.

## Requirements and evidence routes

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

Uploaded files are stored in `EVIDENCE_STORAGE_DIR`, not in a public URL. Set
`WORK_MONGO_URI` to the Work database and mount the storage directory to durable
storage in deployments.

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
failures once, and fail closed if Workspace is unavailable. Project IDs, task
IDs, and requirement IDs are checked against the Work database collections
`tasks` and `requirements` before linking.

An evidence review never changes task status. Requirement acceptance is an
explicit Owner action and does not infer success from task/evidence links.
