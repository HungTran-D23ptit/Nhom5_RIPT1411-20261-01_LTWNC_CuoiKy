import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  CreateReportInput,
  ReportAuditChangesRecord,
  ReportListItem,
  ReportRecord,
  ReportSnapshotRecord,
} from '../interfaces/report.types';
import { ReportSeries, ReportSeriesDocument } from '../schemas/report-series.schema';
import {
  REFERENCED_REPORT_DELETE_CONFLICT_MESSAGE,
  Report,
  ReportAuditAction,
  ReportDocument,
  ReportStatus,
} from '../schemas/report.schema';

function isMongoDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export const DEFAULT_SERIES_LOCK_LEASE_MS = 30_000;

export interface ReportsRepositoryLockOptions {
  lockLeaseMs?: number;
  now?: () => number;
}

export interface AllocatedSeriesVersion {
  version: number;
  reservationLinkId?: string;
}

function isLeaseExpired(
  expiresAt: Date | string | null | undefined,
  nowEpochMs: number,
  forceReclaimUncommitted = false,
): boolean {
  if (forceReclaimUncommitted) return true;
  if (!expiresAt) return true;
  const ts = expiresAt instanceof Date ? expiresAt.getTime() : new Date(expiresAt).getTime();
  if (Number.isNaN(ts)) return true;
  return nowEpochMs >= ts;
}

@Injectable()
export class ReportsRepository {
  private readonly lockLeaseMs: number;
  private readonly nowMs: () => number;

  constructor(
    @InjectModel(Report.name) private readonly reportModel: Model<ReportDocument>,
    @Optional()
    @InjectModel(ReportSeries.name)
    private readonly seriesModel?: Model<ReportSeriesDocument>,
    @Optional()
    lockOptions?: ReportsRepositoryLockOptions,
  ) {
    this.lockLeaseMs = Math.max(100, lockOptions?.lockLeaseMs ?? DEFAULT_SERIES_LOCK_LEASE_MS);
    this.nowMs = lockOptions?.now ?? (() => Date.now());
  }

  private async findMaxExistingReportVersion(projectId: string, seriesId: string): Promise<number> {
    if (typeof this.reportModel.findOne !== 'function') return 0;
    const latest = await this.reportModel
      .findOne({ projectId, seriesId })
      .select('version')
      .sort({ version: -1 })
      .lean();
    return latest?.version ?? 0;
  }

  /**
   * Ensures the durable series document exists with `lastVersion >= floorVersion`
   * and initialized `activeLinks`, `pendingDeletes`, and `deletedReportIds` arrays.
   */
  async ensureSeriesFloor(projectId: string, seriesId: string, floorVersion: number): Promise<void> {
    if (!this.seriesModel) return;
    const normalizedFloor = Math.max(1, floorVersion);
    const now = new Date(this.nowMs());
    try {
      await this.seriesModel.updateOne(
        { projectId, seriesId },
        {
          $max: { lastVersion: normalizedFloor },
          $setOnInsert: {
            createdAt: now,
            activeLinks: [],
            pendingDeletes: [],
            deletedReportIds: [],
          },
          $set: { updatedAt: now },
        },
        { upsert: true },
      );
    } catch (error: unknown) {
      if (isMongoDuplicateKeyError(error)) {
        await this.seriesModel.updateOne(
          { projectId, seriesId },
          {
            $max: { lastVersion: normalizedFloor },
            $set: { updatedAt: now },
          },
        );
        return;
      }
      throw error;
    }
  }

  /**
   * Idempotently ensures every existing report in `(projectId, seriesId)` with a non-null
   * `previousReportId` (whether DRAFT, FINALIZED, or PUBLISHED) is registered in
   * `ReportSeries.activeLinks` so single-document lock checks cover legacy/seeded reports too.
   */
  private async syncPersistedSeriesLinks(projectId: string, seriesId: string): Promise<void> {
    if (!this.seriesModel || typeof this.reportModel.find !== 'function') return;
    const existingInSeries = await this.reportModel
      .find({ projectId, seriesId })
      .select('_id previousReportId')
      .sort({ version: 1 })
      .lean();

    const now = new Date(this.nowMs());
    for (const doc of existingInSeries) {
      if (!doc.previousReportId) continue;
      const childId = String(doc._id);
      await this.seriesModel.updateOne(
        {
          projectId,
          seriesId,
          'activeLinks.childReportId': { $ne: childId },
        },
        {
          $push: {
            activeLinks: {
              linkId: `persisted:${childId}`,
              parentReportId: doc.previousReportId,
              childReportId: childId,
              createdAt: now,
              expiresAt: null,
            },
          },
        },
      );
    }
  }

  /**
   * Reconciles `ReportSeries` lock metadata (`activeLinks`, `pendingDeletes`, `deletedReportIds`)
   * against the actual persisted documents in `reports`.
   *
   * Safety guarantees ("không gỡ khóa mù làm mất bảo vệ race"):
   *  1. Unexpired in-flight `pendingDeletes` locks and `activeLinks(childReportId: null)`
   *     reservations are NEVER stripped during normal runtime requests (`forceReclaimUncommitted = false`).
   *  2. Persisted parent->child links in `reports` are synced into `activeLinks` BEFORE any
   *     expired/restarted `childReportId: null` reservation is removed, so a child inserted right
   *     before a crash/timeout keeps its parent continuously protected.
   *  3. Expired/restarted `pendingDeletes` locks check `reports` first: if the report still exists,
   *     only that `lockId` is released; if the report was already deleted, it is promoted to
   *     `deletedReportIds` and any child link is cleaned up.
   *  4. Stale `deletedReportIds` markers where the report still physically exists in `reports`
   *     (and has no active `pendingDeletes` lock) are removed safely.
   */
  async reconcileSeriesLocks(
    projectId: string,
    seriesId: string,
    options?: { forceReclaimUncommitted?: boolean },
  ): Promise<void> {
    if (!this.seriesModel || typeof this.reportModel.find !== 'function') return;

    const forceReclaim = options?.forceReclaimUncommitted === true;
    const nowEpoch = this.nowMs();
    const now = new Date(nowEpoch);

    const seriesDoc = await this.seriesModel
      .findOne({ projectId, seriesId })
      .select('lastVersion activeLinks pendingDeletes deletedReportIds')
      .lean();

    if (!seriesDoc) return;

    const existingInSeries = await this.reportModel
      .find({ projectId, seriesId })
      .select('_id version previousReportId')
      .sort({ version: 1 })
      .lean();

    const existingById = new Map<string, { _id: unknown; previousReportId?: string | null }>();
    for (const doc of existingInSeries) {
      existingById.set(String(doc._id), doc);
    }

    const doesReportExist = async (
      candidateId: string,
    ): Promise<{ _id: unknown; previousReportId?: string | null } | null> => {
      const fromSeries = existingById.get(candidateId);
      if (fromSeries) return fromSeries;
      if (typeof this.reportModel.findOne !== 'function') return null;
      const direct = await this.reportModel
        .findOne({ _id: candidateId, projectId })
        .select('_id previousReportId')
        .lean();
      if (direct) {
        existingById.set(candidateId, direct);
        return direct;
      }
      return null;
    };

    // Step 1: Promote/sync all persisted child links from `reports` FIRST so parents are never left unprotected.
    for (const doc of existingInSeries) {
      if (!doc.previousReportId) continue;
      const childId = String(doc._id);
      await this.seriesModel.updateOne(
        {
          projectId,
          seriesId,
          'activeLinks.childReportId': { $ne: childId },
        },
        {
          $push: {
            activeLinks: {
              linkId: `persisted:${childId}`,
              parentReportId: doc.previousReportId,
              childReportId: childId,
              createdAt: now,
              expiresAt: null,
            },
          },
        },
      );
    }

    // Step 2: Reconcile `activeLinks` (expired/restarted uncommitted reservations & stale deleted-child links).
    for (const link of seriesDoc.activeLinks ?? []) {
      if (link.childReportId === null || link.childReportId === undefined) {
        if (isLeaseExpired(link.expiresAt, nowEpoch, forceReclaim)) {
          await this.seriesModel.updateOne(
            { projectId, seriesId },
            { $pull: { activeLinks: { linkId: link.linkId, childReportId: null, expiresAt: link.expiresAt ?? null } } },
          );
        }
      } else {
        const childStillExists = await doesReportExist(link.childReportId);
        if (!childStillExists) {
          await this.seriesModel.updateOne(
            { projectId, seriesId },
            {
              $addToSet: { deletedReportIds: link.childReportId },
              $pull: { activeLinks: { childReportId: link.childReportId } },
            },
          );
        }
      }
    }

    // Step 3: Reconcile `pendingDeletes` against actual report presence in `reports`.
    const activePendingReportIds = new Set<string>();
    for (const pending of seriesDoc.pendingDeletes ?? []) {
      if (!isLeaseExpired(pending.expiresAt, nowEpoch, forceReclaim)) {
        activePendingReportIds.add(pending.reportId);
        continue;
      }

      const reportStillExists = await doesReportExist(pending.reportId);
      if (reportStillExists) {
        await this.seriesModel.updateOne(
          { projectId, seriesId },
          { $pull: { pendingDeletes: { lockId: pending.lockId } } },
        );
      } else {
        await this.seriesModel.updateOne(
          { projectId, seriesId },
          {
            $addToSet: { deletedReportIds: pending.reportId },
            $pull: {
              pendingDeletes: { lockId: pending.lockId },
              activeLinks: { childReportId: pending.reportId },
            },
          },
        );
      }
    }

    // Step 4: Heal any stale `deletedReportIds` marker whose report document still physically exists in `reports`.
    for (const deletedId of seriesDoc.deletedReportIds ?? []) {
      if (activePendingReportIds.has(deletedId)) continue;
      const reportStillExists = await doesReportExist(deletedId);
      if (reportStillExists) {
        await this.seriesModel.updateOne(
          {
            projectId,
            seriesId,
            'pendingDeletes.reportId': { $ne: deletedId },
          },
          { $pull: { deletedReportIds: deletedId } },
        );
      }
    }
  }

  /**
   * Reconciles uncommitted reservations and pending delete locks across a series after a
   * single-instance process restart, verifying actual state in `reports` before releasing or promoting.
   */
  async reconcileSeriesAfterRestart(projectId: string, seriesId: string): Promise<void> {
    await this.reconcileSeriesLocks(projectId, seriesId, { forceReclaimUncommitted: true });
  }

  /**
   * Atomically allocates the next monotonic version number AND registers a lease-bounded
   * in-flight `previousReportId` reservation on the single `ReportSeries` document so:
   *  1. If `parentReportId` was already deleted (or is actively mid-delete), allocation is rejected (`409`).
   *  2. Once allocated, any concurrent `deleteDraftByRevision(parentReportId)` is blocked (`409`)
   *     before it can delete the source report, without mutating `baseReport` in `reports`.
   */
  async allocateNextVersionInSeries(params: {
    projectId: string;
    seriesId: string;
    floorVersion: number;
    parentReportId?: string;
    expectedLatestVersion?: number;
  }): Promise<AllocatedSeriesVersion> {
    const existingMax = await this.findMaxExistingReportVersion(params.projectId, params.seriesId);
    const effectiveFloor = Math.max(1, params.floorVersion, existingMax);

    const assertParentExistsInReports = async (): Promise<void> => {
      if (params.parentReportId && typeof this.reportModel.findOne === 'function') {
        const parentStillExists = await this.reportModel
          .findOne({ _id: params.parentReportId, projectId: params.projectId })
          .select('_id')
          .lean();
        if (!parentStillExists) {
          throw new ConflictException(
            'Bản báo cáo nguồn đã bị xóa; vui lòng tải lại danh sách báo cáo.',
          );
        }
      }
    };

    await assertParentExistsInReports();

    if (!this.seriesModel) {
      if (
        params.expectedLatestVersion !== undefined &&
        params.expectedLatestVersion !== effectiveFloor
      ) {
        throw new ConflictException(
          'A newer version already exists in this report series; reload version history',
        );
      }
      return { version: effectiveFloor + 1 };
    }

    await this.ensureSeriesFloor(params.projectId, params.seriesId, effectiveFloor);

    const tryAllocate = async (): Promise<{
      lastVersion: number;
      reservationLinkId?: string;
    } | null> => {
      const nowEpoch = this.nowMs();
      const now = new Date(nowEpoch);
      const expiresAt = new Date(nowEpoch + this.lockLeaseMs);
      const reservationLinkId = params.parentReportId ? randomUUID() : undefined;

      const filter: Record<string, unknown> = {
        projectId: params.projectId,
        seriesId: params.seriesId,
        ...(params.parentReportId
          ? {
              deletedReportIds: { $ne: params.parentReportId },
              'pendingDeletes.reportId': { $ne: params.parentReportId },
            }
          : {}),
        ...(params.expectedLatestVersion !== undefined
          ? { lastVersion: params.expectedLatestVersion }
          : {}),
      };

      const update: Record<string, unknown> = {
        $inc: { lastVersion: 1 },
        $set: { updatedAt: now },
        ...(params.parentReportId && reservationLinkId
          ? {
              $push: {
                activeLinks: {
                  linkId: reservationLinkId,
                  parentReportId: params.parentReportId,
                  childReportId: null,
                  createdAt: now,
                  expiresAt,
                },
              },
            }
          : {}),
      };

      const updated = await this.seriesModel!
        .findOneAndUpdate(filter, update, { new: true })
        .lean();

      if (!updated) return null;
      return {
        lastVersion: updated.lastVersion,
        ...(reservationLinkId ? { reservationLinkId } : {}),
      };
    };

    let allocated = await tryAllocate();
    if (!allocated) {
      // Reconcile expired/restarted/stale markers against actual `reports` state without touching live locks.
      await this.reconcileSeriesLocks(params.projectId, params.seriesId);
      await assertParentExistsInReports();
      allocated = await tryAllocate();
    }

    if (!allocated) {
      const currentSeries = await this.seriesModel
        .findOne({ projectId: params.projectId, seriesId: params.seriesId })
        .select('lastVersion pendingDeletes deletedReportIds')
        .lean();

      const parentDeletedOrDeleting =
        Boolean(params.parentReportId) &&
        (Boolean(currentSeries?.deletedReportIds?.includes(params.parentReportId!)) ||
          Boolean(
            currentSeries?.pendingDeletes?.some((pd) => pd.reportId === params.parentReportId),
          ));

      if (parentDeletedOrDeleting) {
        throw new ConflictException(
          'Bản báo cáo nguồn đã bị xóa; vui lòng tải lại danh sách báo cáo.',
        );
      }

      throw new ConflictException(
        'A newer version already exists in this report series; reload version history',
      );
    }

    return {
      version: allocated.lastVersion,
      ...(allocated.reservationLinkId ? { reservationLinkId: allocated.reservationLinkId } : {}),
    };
  }

  private async reconcileReservationOnCreateError(
    input: CreateReportInput,
    reservationLinkId: string,
  ): Promise<void> {
    if (!this.seriesModel) return;
    try {
      let persistedChild: { _id: unknown } | null = null;
      if (typeof this.reportModel.findOne === 'function') {
        persistedChild = await this.reportModel
          .findOne({
            projectId: input.projectId,
            seriesId: input.seriesId,
            version: input.version,
          })
          .select('_id previousReportId')
          .lean();
      }

      if (persistedChild && input.previousReportId) {
        const childIdStr = String(persistedChild._id);
        await this.seriesModel.updateOne(
          {
            projectId: input.projectId,
            seriesId: input.seriesId,
            'activeLinks.linkId': reservationLinkId,
          },
          {
            $set: {
              'activeLinks.$.childReportId': childIdStr,
              'activeLinks.$.expiresAt': null,
              updatedAt: new Date(this.nowMs()),
            },
          },
        );
        return;
      }

      await this.seriesModel.updateOne(
        { projectId: input.projectId, seriesId: input.seriesId },
        { $pull: { activeLinks: { linkId: reservationLinkId, childReportId: null } } },
      );
    } catch {
      // MongoDB is unreachable right now; keep lease-bounded reservation in place until recovery.
    }
  }

  async create(input: CreateReportInput, reservationLinkId?: string): Promise<ReportRecord> {
    await this.ensureSeriesFloor(input.projectId, input.seriesId, input.version);

    if (this.seriesModel && input.previousReportId && reservationLinkId) {
      const nowEpoch = this.nowMs();
      const renewedReservation = await this.seriesModel
        .findOneAndUpdate(
          {
            projectId: input.projectId,
            seriesId: input.seriesId,
            'activeLinks.linkId': reservationLinkId,
            deletedReportIds: { $ne: input.previousReportId },
            'pendingDeletes.reportId': { $ne: input.previousReportId },
          },
          {
            $set: {
              'activeLinks.$.expiresAt': new Date(nowEpoch + this.lockLeaseMs),
              updatedAt: new Date(nowEpoch),
            },
          },
          { new: true },
        )
        .lean();

      if (!renewedReservation) {
        throw new ConflictException(
          'Bản báo cáo nguồn đã bị xóa; vui lòng tải lại danh sách báo cáo.',
        );
      }
    }

    let createdObj: ReportRecord;
    try {
      const created = await this.reportModel.create(input);
      createdObj = created.toObject() as unknown as ReportRecord;
    } catch (error: unknown) {
      if (this.seriesModel && reservationLinkId) {
        await this.reconcileReservationOnCreateError(input, reservationLinkId);
      }
      if (isMongoDuplicateKeyError(error)) {
        throw new ConflictException(
          'Another report version was created concurrently; reload version history',
        );
      }
      if (
        this.seriesModel &&
        input.version === 1 &&
        input.previousReportId === null &&
        typeof this.reportModel.countDocuments === 'function'
      ) {
        try {
          const count = await this.reportModel.countDocuments({
            projectId: input.projectId,
            seriesId: input.seriesId,
          });
          if (count === 0) {
            await this.seriesModel.deleteOne({
              projectId: input.projectId,
              seriesId: input.seriesId,
              lastVersion: 1,
            });
          }
        } catch {
          // Ignore secondary cleanup error if MongoDB is temporarily unavailable.
        }
      }
      throw error;
    }

    const createdIdStr = String(createdObj._id);
    if (this.seriesModel && input.previousReportId) {
      try {
        const now = new Date(this.nowMs());
        if (reservationLinkId) {
          const commitRes = await this.seriesModel.updateOne(
            {
              projectId: input.projectId,
              seriesId: input.seriesId,
              'activeLinks.linkId': reservationLinkId,
            },
            {
              $set: {
                'activeLinks.$.childReportId': createdIdStr,
                'activeLinks.$.expiresAt': null,
                updatedAt: now,
              },
            },
          );

          if (commitRes.matchedCount === 0) {
            const parentStillExists =
              typeof this.reportModel.findOne === 'function'
                ? await this.reportModel
                    .findOne({ _id: input.previousReportId, projectId: input.projectId })
                    .select('_id')
                    .lean()
                : true;
            if (!parentStillExists) {
              if (typeof this.reportModel.findOneAndDelete === 'function') {
                await this.reportModel
                  .findOneAndDelete({ _id: createdObj._id, projectId: input.projectId })
                  .lean();
              }
              throw new ConflictException(
                'Bản báo cáo nguồn đã bị xóa; vui lòng tải lại danh sách báo cáo.',
              );
            }

            await this.seriesModel.updateOne(
              {
                projectId: input.projectId,
                seriesId: input.seriesId,
                'activeLinks.childReportId': { $ne: createdIdStr },
              },
              {
                $push: {
                  activeLinks: {
                    linkId: `persisted:${createdIdStr}`,
                    parentReportId: input.previousReportId,
                    childReportId: createdIdStr,
                    createdAt: now,
                    expiresAt: null,
                  },
                },
              },
            );
          }
        } else {
          await this.seriesModel.updateOne(
            {
              projectId: input.projectId,
              seriesId: input.seriesId,
              'activeLinks.childReportId': { $ne: createdIdStr },
            },
            {
              $push: {
                activeLinks: {
                  linkId: `persisted:${createdIdStr}`,
                  parentReportId: input.previousReportId,
                  childReportId: createdIdStr,
                  createdAt: now,
                  expiresAt: null,
                },
              },
            },
          );
        }
      } catch (commitError: unknown) {
        if (commitError instanceof ConflictException) {
          throw commitError;
        }
        // Child document is already durably saved in `reports`; never $pull `reservationLinkId`.
      }
    }

    return createdObj;
  }

  async findPaged(
    filter: Record<string, unknown>,
    page: number,
    limit: number,
  ): Promise<{ items: ReportListItem[]; total: number }> {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.reportModel
        .find(filter)
        .select(
          'seriesId version previousReportId title type status subjectUserId snapshot.scope snapshot.dateRange createdAt updatedAt lastRefreshedAt revision aiStatus',
        )
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.reportModel.countDocuments(filter),
    ]);

    return {
      items: items as unknown as ReportListItem[],
      total,
    };
  }

  async findByIdInProject(reportId: string, projectId: string): Promise<ReportRecord | null> {
    const doc = await this.reportModel.findOne({ _id: reportId, projectId }).lean();
    return (doc as unknown as ReportRecord | null) ?? null;
  }

  async findLatestVersionInSeries(projectId: string, seriesId: string): Promise<number> {
    const [existingMax, seriesDoc] = await Promise.all([
      this.findMaxExistingReportVersion(projectId, seriesId),
      this.seriesModel
        ? this.seriesModel.findOne({ projectId, seriesId }).select('lastVersion').lean()
        : Promise.resolve(null),
    ]);
    return Math.max(existingMax, seriesDoc?.lastVersion ?? 0);
  }

  async findSeriesInProject(projectId: string, seriesId: string): Promise<ReportRecord[]> {
    const docs = await this.reportModel
      .find({ projectId, seriesId })
      .select(
        'projectId seriesId version previousReportId title type status subjectUserId viewerGrants snapshot.scope snapshot.dateRange createdAt updatedAt lastRefreshedAt revision aiStatus',
      )
      .sort({ version: -1, _id: -1 })
      .lean();
    return docs as unknown as ReportRecord[];
  }

  async updateDraftByRevision(params: {
    reportId: string;
    projectId: string;
    revision: number;
    actorId: string;
    changes: ReportAuditChangesRecord;
  }): Promise<{ _id: unknown; revision: number } | null> {
    const updated = await this.reportModel
      .findOneAndUpdate(
        {
          _id: params.reportId,
          projectId: params.projectId,
          status: 'DRAFT',
          revision: params.revision,
        },
        {
          $set: params.changes,
          $inc: { revision: 1 },
          $push: {
            auditEvents: {
              action: 'UPDATE_DRAFT',
              actorId: params.actorId,
              at: new Date(),
              revision: params.revision,
              changes: params.changes,
            },
          },
        },
        { new: true, runValidators: true },
      )
      .lean();

    if (!updated) return null;
    return { _id: updated._id, revision: updated.revision };
  }

  /**
   * Cập nhật nguyên tử một báo cáo đang ở `fromStatus` với đúng `revision` mong đợi
   * (dùng cho chốt — mục 65, công bố — mục 67, nhận xét thành viên — mục 64).
   * Trả về `null` khi trạng thái hoặc revision đã thay đổi (để service trả 409).
   */
  async transitionByRevision(params: {
    reportId: string;
    projectId: string;
    revision: number;
    fromStatus: ReportStatus;
    set: Record<string, unknown>;
    action: ReportAuditAction;
    actorId: string;
    changes: ReportAuditChangesRecord;
  }): Promise<ReportRecord | null> {
    const updated = await this.reportModel
      .findOneAndUpdate(
        {
          _id: params.reportId,
          projectId: params.projectId,
          status: params.fromStatus,
          revision: params.revision,
        },
        {
          $set: params.set,
          $inc: { revision: 1 },
          $push: {
            auditEvents: {
              action: params.action,
              actorId: params.actorId,
              at: new Date(),
              revision: params.revision,
              changes: params.changes,
            },
          },
        },
        { new: true, runValidators: true },
      )
      .lean();
    return (updated as unknown as ReportRecord) ?? null;
  }

  /**
   * Mục chia sẻ báo cáo cá nhân: thay danh sách người được xem (`viewerGrants`) theo đúng revision.
   * Không đổi nội dung báo cáo nên áp dụng được ở mọi trạng thái; chỉ báo cáo PERSONAL.
   */
  async setViewerGrantsByRevision(params: {
    reportId: string;
    projectId: string;
    revision: number;
    viewerIds: string[];
    actorId: string;
  }): Promise<ReportRecord | null> {
    const updated = await this.reportModel
      .findOneAndUpdate(
        {
          _id: params.reportId,
          projectId: params.projectId,
          type: 'PERSONAL',
          revision: params.revision,
        },
        {
          $set: { viewerGrants: params.viewerIds },
          $inc: { revision: 1 },
          $push: {
            auditEvents: {
              action: 'SHARE',
              actorId: params.actorId,
              at: new Date(),
              revision: params.revision,
              changes: { viewerIds: params.viewerIds },
            },
          },
        },
        { new: true, runValidators: true },
      )
      .lean();
    return (updated as unknown as ReportRecord) ?? null;
  }

  async refreshDraftByRevision(params: {
    reportId: string;
    projectId: string;
    revision: number;
    actorId: string;
    snapshot: ReportSnapshotRecord;
    previousTaskCount: number;
    invalidatedAiStatus: string;
  }): Promise<ReportRecord | null> {
    const now = new Date();
    const auditChanges: ReportAuditChangesRecord = {
      previousTaskCount: params.previousTaskCount,
      newTaskCount: params.snapshot.tasks.length,
      invalidatedAiStatus: params.invalidatedAiStatus,
    };

    const updated = await this.reportModel
      .findOneAndUpdate(
        {
          _id: params.reportId,
          projectId: params.projectId,
          status: 'DRAFT',
          revision: params.revision,
        },
        {
          $set: {
            snapshot: params.snapshot,
            aiStatus: 'PENDING',
            lastRefreshedAt: now,
          },
          $inc: { revision: 1 },
          $push: {
            auditEvents: {
              action: 'REFRESH_SNAPSHOT',
              actorId: params.actorId,
              at: now,
              revision: params.revision,
              changes: auditChanges,
            },
          },
        },
        { new: true, runValidators: true },
      )
      .lean();

    return (updated as unknown as ReportRecord | null) ?? null;
  }

  private async reconcileOwnPendingDelete(params: {
    projectId: string;
    seriesId: string;
    reportId: string;
    reportIdStr: string;
    lockId: string;
  }): Promise<void> {
    if (!this.seriesModel) return;
    try {
      const stillExists =
        typeof this.reportModel.findOne === 'function'
          ? await this.reportModel
              .findOne({ _id: params.reportId, projectId: params.projectId })
              .select('_id')
              .lean()
          : null;

      const now = new Date(this.nowMs());
      if (stillExists) {
        await this.seriesModel.updateOne(
          { projectId: params.projectId, seriesId: params.seriesId },
          {
            $pull: { pendingDeletes: { lockId: params.lockId } },
            $set: { updatedAt: now },
          },
        );
      } else {
        await this.seriesModel.updateOne(
          { projectId: params.projectId, seriesId: params.seriesId },
          {
            $addToSet: { deletedReportIds: params.reportIdStr },
            $pull: {
              pendingDeletes: { lockId: params.lockId },
              activeLinks: { childReportId: params.reportIdStr },
            },
            $set: { updatedAt: now },
          },
        );
      }
    } catch {
      // MongoDB is unreachable right now; keep lease-bounded `pendingDeletes` entry intact
      // so concurrent createVersion remains blocked until state can be verified upon recovery.
    }
  }

  /**
   * Deletes a DRAFT report matching `revision` ONLY when no other report version
   * (DRAFT, FINALIZED, or PUBLISHED, including concurrent in-flight `createVersion`)
   * references it via `previousReportId`.
   *
   * Coordinates atomically through the single `ReportSeries` document using a lease-bounded
   * `pendingDeletes` lock first, and commits `deletedReportIds` ONLY after deletion is verified,
   * reconciling actual `reports` state on mid-step errors, retries, and restarts.
   */
  async deleteDraftByRevision(params: {
    reportId: string;
    projectId: string;
    revision: number;
  }): Promise<boolean> {
    const reportIdStr = String(params.reportId);

    if (typeof this.reportModel.findOne === 'function') {
      const target = await this.reportModel
        .findOne({ _id: params.reportId, projectId: params.projectId })
        .select('_id seriesId version status revision previousReportId')
        .lean();

      if (!target || target.status !== 'DRAFT') {
        return false;
      }

      const seriesId = target.seriesId || reportIdStr;
      const targetVersion = target.version || 1;

      const referencingChild = await this.reportModel
        .findOne({
          projectId: params.projectId,
          previousReportId: reportIdStr,
        })
        .select('_id status')
        .lean();

      if (referencingChild) {
        throw new ConflictException(REFERENCED_REPORT_DELETE_CONFLICT_MESSAGE);
      }

      if (target.revision !== params.revision) {
        return false;
      }

      if (this.seriesModel) {
        await this.ensureSeriesFloor(params.projectId, seriesId, targetVersion);
        await this.syncPersistedSeriesLinks(params.projectId, seriesId);

        const tryAcquireDeleteLock = async (): Promise<{
          lockId: string;
          expiresAtMs: number;
        } | null> => {
          const nowEpoch = this.nowMs();
          const now = new Date(nowEpoch);
          const expiresAt = new Date(nowEpoch + this.lockLeaseMs);
          const lockId = randomUUID();

          const lockedSeries = await this.seriesModel!
            .findOneAndUpdate(
              {
                projectId: params.projectId,
                seriesId,
                'activeLinks.parentReportId': { $ne: reportIdStr },
                deletedReportIds: { $ne: reportIdStr },
                'pendingDeletes.reportId': { $ne: reportIdStr },
              },
              {
                $push: {
                  pendingDeletes: {
                    lockId,
                    reportId: reportIdStr,
                    createdAt: now,
                    expiresAt,
                  },
                },
                $max: { lastVersion: targetVersion },
                $set: { updatedAt: now },
              },
              { new: true },
            )
            .lean();

          if (!lockedSeries) return null;
          return { lockId, expiresAtMs: expiresAt.getTime() };
        };

        let acquired = await tryAcquireDeleteLock();
        if (!acquired) {
          // Reconcile expired/restarted/stale markers against actual `reports` state without touching live locks.
          await this.reconcileSeriesLocks(params.projectId, seriesId);
          acquired = await tryAcquireDeleteLock();
        }

        if (!acquired) {
          const latestSeries = await this.seriesModel
            .findOne({ projectId: params.projectId, seriesId })
            .select('activeLinks pendingDeletes deletedReportIds')
            .lean();
          const isReferenced = latestSeries?.activeLinks?.some(
            (link) => link.parentReportId === reportIdStr,
          );
          if (isReferenced) {
            throw new ConflictException(REFERENCED_REPORT_DELETE_CONFLICT_MESSAGE);
          }
          return false;
        }

        let deleted: unknown = null;
        try {
          if (this.nowMs() >= acquired.expiresAtMs) {
            await this.reconcileOwnPendingDelete({
              projectId: params.projectId,
              seriesId,
              reportId: params.reportId,
              reportIdStr,
              lockId: acquired.lockId,
            });
            return false;
          }

          deleted = await this.reportModel
            .findOneAndDelete({
              _id: params.reportId,
              projectId: params.projectId,
              status: 'DRAFT',
              revision: params.revision,
            })
            .lean();
        } catch (error: unknown) {
          await this.reconcileOwnPendingDelete({
            projectId: params.projectId,
            seriesId,
            reportId: params.reportId,
            reportIdStr,
            lockId: acquired.lockId,
          });
          throw error;
        }

        if (!deleted) {
          await this.reconcileOwnPendingDelete({
            projectId: params.projectId,
            seriesId,
            reportId: params.reportId,
            reportIdStr,
            lockId: acquired.lockId,
          });
          return false;
        }

        try {
          await this.seriesModel.updateOne(
            { projectId: params.projectId, seriesId },
            {
              $addToSet: { deletedReportIds: reportIdStr },
              $pull: {
                pendingDeletes: { lockId: acquired.lockId },
                activeLinks: { childReportId: reportIdStr },
              },
              $set: { updatedAt: new Date(this.nowMs()) },
            },
          );
        } catch {
          // Physical deletion already succeeded; `pendingDeletes` continues blocking concurrent
          // createVersion until `reconcileSeriesLocks` or startup recovery finalizes `deletedReportIds`.
        }
        return true;
      }
    }

    const deleted = await this.reportModel
      .findOneAndDelete({
        _id: params.reportId,
        projectId: params.projectId,
        status: 'DRAFT',
        revision: params.revision,
      })
      .lean();

    if (!deleted) {
      return false;
    }

    const seriesId = deleted.seriesId || String(deleted._id);
    await this.ensureSeriesFloor(params.projectId, seriesId, deleted.version || 1);
    return true;
  }
}
