import {
  AnalysisTask,
  DateRangeMetadata,
  OverviewMetrics,
  PersonalReportInsights,
  ProjectReportInsights,
  ProjectReportSummaryMetrics,
  SnapshotDataQuality,
} from '../../analysis/analysis.calculator';
import {
  ReportAiStatus,
  ReportAuditAction,
  ReportDataSource,
  ReportSnapshotScope,
  ReportStatus,
  ReportType,
} from '../schemas/report.schema';

export interface ReportSnapshotRecord {
  scope: ReportSnapshotScope;
  dateRange?: DateRangeMetadata;
  dataSource: ReportDataSource;
  tasks: AnalysisTask[];
  overview: OverviewMetrics;
  dataQuality?: SnapshotDataQuality;
  projectInsights?: ProjectReportInsights;
  personalInsights?: PersonalReportInsights;
}

export interface ReportAuditChangesRecord {
  title?: string;
  ownerComment?: string;
  previousTaskCount?: number;
  newTaskCount?: number;
  invalidatedAiStatus?: string;
  previousReportId?: string;
  version?: number;
}

export interface ReportAuditEventRecord {
  action: ReportAuditAction;
  actorId: string;
  at: Date;
  revision: number;
  changes: ReportAuditChangesRecord;
}

export interface ReportRecord {
  _id: unknown;
  projectId: string;
  seriesId: string;
  version: number;
  previousReportId: string | null;
  type: ReportType;
  subjectUserId?: string;
  title: string;
  status: ReportStatus;
  createdBy: string;
  snapshot: ReportSnapshotRecord;
  auditEvents: ReportAuditEventRecord[];
  revision: number;
  ownerComment: string;
  aiStatus: ReportAiStatus;
  lastRefreshedAt: Date | null;
  viewerGrants: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface CreateReportInput {
  projectId: string;
  seriesId: string;
  version: number;
  previousReportId: string | null;
  type: ReportType;
  subjectUserId?: string;
  title: string;
  createdBy: string;
  snapshot: ReportSnapshotRecord;
  auditEvents?: ReportAuditEventRecord[];
}

export interface ReportListItem {
  _id: unknown;
  seriesId: string;
  version: number;
  previousReportId: string | null;
  title: string;
  type: ReportType;
  status: ReportStatus;
  subjectUserId?: string;
  snapshot?: {
    scope: ReportSnapshotScope;
    dateRange?: DateRangeMetadata;
  };
  createdAt?: Date;
  updatedAt?: Date;
  lastRefreshedAt?: Date | null;
  revision: number;
  aiStatus: ReportAiStatus;
}

export interface ReportListResult {
  items: ReportListItem[];
  page: number;
  limit: number;
  total: number;
}

export interface ReportVersionItem {
  _id: unknown;
  seriesId: string;
  version: number;
  previousReportId: string | null;
  title: string;
  type: ReportType;
  status: ReportStatus;
  subjectUserId?: string;
  snapshot?: {
    scope: ReportSnapshotScope;
    dateRange?: DateRangeMetadata;
  };
  revision: number;
  aiStatus: ReportAiStatus;
  lastRefreshedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ReportVersionHistoryResult {
  seriesId: string;
  latestVersion: number;
  items: ReportVersionItem[];
}

export interface PublicProjectReportSummary {
  _id: unknown;
  seriesId: string;
  version: number;
  title: string;
  type: ReportType;
  status: ReportStatus;
  scope: ReportSnapshotScope;
  dateRange?: DateRangeMetadata;
  overview: OverviewMetrics;
  projectSummary?: ProjectReportSummaryMetrics;
}

export interface UpdateDraftResult {
  id: unknown;
  revision: number;
}

export interface DeleteDraftResult {
  deleted: boolean;
}
