import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'utils/axios';
import { SegmentedProgress } from './components/SegmentedProgress';
import { PlaneDropdown } from './components/PlaneDropdown';
import { PlaneDatePicker } from './components/PlaneDatePicker';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';

const SOURCE_EXCLUSION_LABELS = {
  MULTIPLE_ASSIGNEES: 'Có nhiều hơn 1 người phụ trách',
  UNASSIGNED: 'Chưa có người phụ trách',
  MISSING_DUE_DATE: 'Chưa có hạn chót',
  UNSUPPORTED_STATUS: 'Trạng thái không hợp lệ',
  INVALID_RECORD: 'Dữ liệu công việc lỗi',
};

// Explicit local integration project. Never infer a real project ID from a display name.
const DEFAULT_PROJECT_ID = 'demo-analytics';
const PAGE_LIMIT = 20;
const formatOverdue = (hours) => hours < 1 ? (hours < 1 / 60 ? 'dưới 1 phút' : Math.round(hours * 60) + ' phút') : hours < 24 ? hours + ' giờ' : (Math.round(hours / 24 * 100) / 100) + ' ngày';
const host = import.meta.env.VITE_ANALYTICS_API_URL || 'http://localhost:3004';
const unwrap = (response) => response.data.data;

const CONFLICT_MESSAGES_VI = {
  'A newer version already exists in this report series; reload version history':
    'Đã có phiên bản mới hơn trong chuỗi báo cáo này. Hệ thống đã tải lại lịch sử phiên bản.',
  'Another report version was created concurrently; reload version history':
    'Một phiên bản khác vừa được tạo đồng thời. Hệ thống đã tải lại lịch sử phiên bản.',
  'Report is not editable or revision changed; reload the report':
    'Báo cáo không còn ở trạng thái bản nháp hoặc đã được cập nhật ở phiên làm việc khác.',
  'Report is not editable or revision changed':
    'Báo cáo không còn ở trạng thái bản nháp hoặc lần lưu đã thay đổi.',
  'Report not found': 'Không tìm thấy báo cáo (có thể bản nháp đã bị xóa).',
  'Report status or revision changed; reload the report':
    'Trạng thái báo cáo vừa thay đổi ở phiên làm việc khác. Hệ thống đã tải lại báo cáo.',
};

const errorMessage = (error) => {
  if (Array.isArray(error?.message)) {
    return error.message.join(', ');
  }
  const raw = error?.message;
  if (raw === 'Network Error') {
    return 'Không thể kết nối dịch vụ Báo cáo (localhost:3004). Vui lòng kiểm tra dịch vụ đang chạy rồi bấm Tải lại.';
  }
  if (typeof raw === 'string' && CONFLICT_MESSAGES_VI[raw]) {
    return CONFLICT_MESSAGES_VI[raw];
  }
  return raw || 'Không thể kết nối dịch vụ Báo cáo';
};

const REPORT_STATUS_META = {
  DRAFT: {
    label: 'Bản nháp',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#F59E0B]',
  },
  FINALIZED: {
    label: 'Đã chốt',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#3f76ff]',
  },
  PUBLISHED: {
    label: 'Đã công bố',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#10b981]',
  },
};

const TASK_STATUS_META = {
  BACKLOG: {
    label: 'Chờ lên lịch',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#94a3b8]',
  },
  TODO: {
    label: 'Cần làm',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#94a3b8]',
  },
  IN_PROGRESS: {
    label: 'Đang làm',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#3f76ff]',
  },
  IN_REVIEW: {
    label: 'Chờ duyệt',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#F59E0B]',
  },
  DONE: {
    label: 'Đã duyệt',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#10b981]',
  },
};

const TASK_PRIORITY_META = {
  URGENT: {
    label: 'Khẩn cấp',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#ef4444]',
  },
  HIGH: {
    label: 'Cao',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#F97316]',
  },
  MEDIUM: {
    label: 'Trung bình',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#F59E0B]',
  },
  LOW: {
    label: 'Thấp',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#3f76ff]',
  },
  NONE: {
    label: 'Chưa đặt',
    className: 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#94a3b8]',
  },
};

const REPORT_TYPE_LABELS = {
  PROJECT: 'Tổng thể dự án',
  PERSONAL: 'Cá nhân',
};

const AI_STATUS_LABELS = {
  PENDING: 'Chưa tổng hợp nhận xét AI',
  RUNNING: 'Đang tổng hợp nhận xét AI',
  SUCCEEDED: 'Đã có đề xuất nhận xét AI',
  FAILED: 'Tổng hợp AI tạm gián đoạn',
};

const DATA_SOURCE_LABELS = {
  DEVELOPMENT_FIXTURE: 'Bộ dữ liệu mẫu thử nghiệm',
  BOARD: 'Bảng công việc dự án',
};

const SAMPLE_MEMBER_LABELS = {
  'demo-member-1': 'Thành viên mẫu 1',
  'demo-member-2': 'Thành viên mẫu 2',
};

const DATE_BASIS_LABELS = {
  CREATED_AT: 'Theo ngày tạo công việc',
  SUBMITTED_AT: 'Theo ngày nộp bài',
  APPROVED_AT: 'Theo ngày trưởng nhóm duyệt',
};

function getStatusBadge(status) {
  const meta = REPORT_STATUS_META[status] || {
    label: status || 'Không xác định',
    className: "border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#94a3b8]",
  };
  return (
    <span className={`px-2 py-0.5 rounded text-[11px] font-medium shrink-0 ${meta.className}`}>
      {meta.label}
    </span>
  );
}

function formatSubjectName(subjectUserId) {
  if (!subjectUserId) return '';
  return SAMPLE_MEMBER_LABELS[subjectUserId]
    ? `${SAMPLE_MEMBER_LABELS[subjectUserId]} (${subjectUserId})`
    : subjectUserId;
}

function formatScopeSummary(snapshot) {
  if (!snapshot || snapshot.scope !== 'DATE_RANGE' || !snapshot.dateRange) {
    return 'Toàn bộ công việc tại thời điểm chụp';
  }
  const { fromDate, toDate, dateBasis, periodLabel } = snapshot.dateRange;
  const basisLabel = DATE_BASIS_LABELS[dateBasis] || dateBasis;
  const labelPrefix = periodLabel ? `${periodLabel} · ` : '';
  return `${labelPrefix}${fromDate} đến ${toDate} (${basisLabel}, giờ VN)`;
}

function formatVietnameseDateTime(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatHours(val) {
  if (val === null || val === undefined) return '—';
  return `${val} giờ`;
}

/* Mục 63: dấu vết bấm giờ & minh chứng của task trong snapshot. */
function formatTrackedTime(seconds) {
  if (typeof seconds !== 'number') return '—';
  if (seconds <= 0) return '0 phút';
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (!h) return `${m} phút`;
  return m ? `${h} giờ ${m} phút` : `${h} giờ`;
}

function sumTrace(tasks) {
  let traced = 0;
  const total = { trackedSeconds: 0, timeEntryCount: 0, evidenceCount: 0, approvedEvidenceCount: 0 };
  for (const t of tasks) {
    if (!t?.trace) continue;
    traced += 1;
    total.trackedSeconds += t.trace.trackedSeconds || 0;
    total.timeEntryCount += t.trace.timeEntryCount || 0;
    total.evidenceCount += t.trace.evidenceCount || 0;
    total.approvedEvidenceCount += t.trace.approvedEvidenceCount || 0;
  }
  return traced ? total : null;
}

function TraceCell({ trace }) {
  if (!trace) return <span className="text-[#94a3b8]">—</span>;
  return (
    <div className="leading-tight">
      <div className="font-semibold text-[#0f172a] dark:text-[#f8fafc]">{formatTrackedTime(trace.trackedSeconds)}</div>
      <div className="text-[10px] text-[#64748b] dark:text-[#94a3b8]">
        Minh chứng {trace.approvedEvidenceCount}/{trace.evidenceCount} đã duyệt
      </div>
    </div>
  );
}

function parseFilenameFromDisposition(disposition, fallbackName) {
  if (typeof disposition !== 'string') return fallbackName;
  const match = /filename="?([^";\r\n]+)"?/i.exec(disposition);
  return match?.[1] ? match[1].trim() : fallbackName;
}

export default function ReportsPage({ projectId = DEFAULT_PROJECT_ID }) {
  const { hasProjectPermission, isProjectClosed } = useProject();
  const base = `${host}/analytics/projects/${encodeURIComponent(projectId)}`;

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [permissions, setPermissions] = useState([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [listTypeFilter, setListTypeFilter] = useState('ALL');
  const [showProjectTaskTrace, setShowProjectTaskTrace] = useState(false);
  const [activeTaskModal, setActiveTaskModal] = useState(null);
  const [reportExpanded, setReportExpanded] = useState(false);
  const reportPanelRef = useRef(null);
  useEffect(() => {
    if (!reportExpanded) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    reportPanelRef.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; previousFocus?.focus?.(); };
  }, [reportExpanded]);

  const [type, setType] = useState('PROJECT');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(projectId === DEFAULT_PROJECT_ID ? 'demo-member-1' : '');
  const [memberOptions, setMemberOptions] = useState([]);
  const [shareDraft, setShareDraft] = useState('');
  const [scopeMode, setScopeMode] = useState('ALL');
  const [fromDate, setFromDate] = useState('2026-11-24');
  const [toDate, setToDate] = useState('2026-11-27');
  const [dateBasis, setDateBasis] = useState('SUBMITTED_AT');
  const [periodLabel, setPeriodLabel] = useState('');

  const [selected, setSelected] = useState(null);
  const [versions, setVersions] = useState([]);
  const [latestSeriesVersion, setLatestSeriesVersion] = useState(null);
  const [comment, setComment] = useState('');
  const [confirmRefresh, setConfirmRefresh] = useState(false);
  const [confirmWorkflow, setConfirmWorkflow] = useState(null); // 'FINALIZE' | 'PUBLISH' | null
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [memberCommentDraft, setMemberCommentDraft] = useState('');
  const [exportingFormat, setExportingFormat] = useState(null);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [page, setPage] = useState(1);

  const listReqSeqRef = useRef(0);
  const detailReqSeqRef = useRef(0);
  const activeProjectRef = useRef(projectId);
  const mountedRef = useRef(true);
  const autoSelectedInitialRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      listReqSeqRef.current += 1;
      detailReqSeqRef.current += 1;
    };
  }, []);

  const invalidDateRange =
    scopeMode === 'DATE_RANGE' && (!fromDate || !toDate || fromDate > toDate);

  // Clear project-scoped report state immediately when projectId changes.
  useEffect(() => {
    if (activeProjectRef.current !== projectId) {
      activeProjectRef.current = projectId;
      autoSelectedInitialRef.current = false;
      listReqSeqRef.current += 1;
      detailReqSeqRef.current += 1;
      setItems([]);
      setTotal(0);
      setPermissions([]);
      setSelected(null);
      setVersions([]);
      setLatestSeriesVersion(null);
      setComment('');
      setConfirmRefresh(false);
      setIsCreateOpen(false);
      setShowProjectTaskTrace(false);
      setError('');
      setErrorCode(null);
      setInitialLoading(true);
      setPage(1);
      setSubject(projectId === DEFAULT_PROJECT_ID ? 'demo-member-1' : '');
      setShareDraft('');
    }
  }, [projectId]);

  // Gợi ý mã thành viên (người đang có việc trong dự án) cho ô chọn thành viên và ô chia sẻ.
  // Khi có API danh sách thành viên kèm tên, thay nguồn gợi ý ở đây.
  useEffect(() => {
    let cancelled = false;
    const sample = projectId === DEFAULT_PROJECT_ID ? Object.keys(SAMPLE_MEMBER_LABELS) : [];
    setMemberOptions(sample);
    axios
      .get(`${base}/analysis/workload`, { skipToast: true })
      .then((res) => {
        if (cancelled) return;
        const rows = unwrap(res);
        const ids = Array.isArray(rows) ? rows.map((r) => String(r.userId)).filter(Boolean) : [];
        setMemberOptions([...new Set([...sample, ...ids])]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [base, projectId]);

  const loadDetailAndVersions = useCallback(
    async (reportId) => {
      const reqId = ++detailReqSeqRef.current;
      const reqProject = projectId;
      try {
        const [detailRes, versionsRes] = await Promise.all([
          axios.get(`${base}/reports/${reportId}`, { skipToast: true }),
          axios.get(`${base}/reports/${reportId}/versions`, { skipToast: true }),
        ]);
        if (
          !mountedRef.current ||
          reqId !== detailReqSeqRef.current ||
          reqProject !== activeProjectRef.current
        ) {
          return null;
        }
        const detailData = unwrap(detailRes);
        const versionsData = unwrap(versionsRes);
        setSelected(detailData);
        setComment(detailData.ownerComment || '');
        setVersions(Array.isArray(versionsData?.items) ? versionsData.items : []);
        setLatestSeriesVersion(
          typeof versionsData?.latestVersion === 'number' ? versionsData.latestVersion : null,
        );
        setConfirmRefresh(false);
        setConfirmWorkflow(null);
        setEditingMemberId(null);
        return detailData;
      } catch (err) {
        if (
          mountedRef.current &&
          reqId === detailReqSeqRef.current &&
          reqProject === activeProjectRef.current &&
          err?.statusCode === 404
        ) {
          setSelected(null);
          setVersions([]);
          setLatestSeriesVersion(null);
          setComment('');
          setConfirmRefresh(false);
        }
        throw err;
      }
    },
    [base, projectId],
  );

  const loadList = useCallback(
    async (targetPage = page, signal) => {
      const reqId = ++listReqSeqRef.current;
      const reqProject = projectId;
      const [caps, list] = await Promise.all([
        axios.get(`${base}/analysis/capabilities`, { skipToast: true, signal }),
        axios.get(`${base}/reports`, {
          params: { page: targetPage, limit: PAGE_LIMIT },
          skipToast: true,
          signal,
        }),
      ]);
      if (
        !mountedRef.current ||
        reqId !== listReqSeqRef.current ||
        reqProject !== activeProjectRef.current
      ) {
        return null;
      }
      const listData = unwrap(list);
      const nextTotal =
        typeof listData.total === 'number' ? listData.total : listData.items.length;
      setPermissions(unwrap(caps).permissions);
      setItems(listData.items);
      setTotal(nextTotal);
      return listData;
    },
    [base, page, projectId],
  );

  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError('');
    setErrorCode(null);
    loadList(page, controller.signal)
      .then((listData) => {
        if (
          !controller.signal.aborted &&
          mountedRef.current &&
          !autoSelectedInitialRef.current &&
          listData?.items?.length > 0
        ) {
          autoSelectedInitialRef.current = true;
          return loadDetailAndVersions(listData.items[0]._id);
        }
        return null;
      })
      .catch((e) => {
        if (!controller.signal.aborted && mountedRef.current) {
          setErrorCode(e?.statusCode || null);
          setError(errorMessage(e));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted && mountedRef.current) {
          setBusy(false);
          setInitialLoading(false);
        }
      });
    return () => {
      controller.abort();
    };
  }, [loadList, loadDetailAndVersions, page]);

  async function run(action, { reloadReportIdOnConflict } = {}) {
    setBusy(true);
    setError('');
    setErrorCode(null);
    try {
      await action();
    } catch (e) {
      if (!mountedRef.current) return;
      const msg = errorMessage(e);
      const code = e?.statusCode || null;
      if (code === 409 && reloadReportIdOnConflict) {
        try {
          await Promise.all([loadDetailAndVersions(reloadReportIdOnConflict), loadList(page)]);
        } catch {
          await loadList(page).catch(() => {});
        }
      }
      setErrorCode(code);
      setError(msg);
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  }

  async function create(e) {
    e.preventDefault();
    if (invalidDateRange) {
      setError('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
      return;
    }
    if (type === 'PERSONAL' && !subject.trim()) {
      setError('Chọn hoặc nhập mã thành viên cần thống kê.');
      return;
    }
    await run(async () => {
      const scope =
        scopeMode === 'DATE_RANGE'
          ? {
              mode: 'DATE_RANGE',
              fromDate,
              toDate,
              dateBasis,
              ...(periodLabel.trim() ? { periodLabel: periodLabel.trim() } : {}),
            }
          : { mode: 'ALL' };

      const created = unwrap(
        await axios.post(
          `${base}/reports`,
          {
            type,
            title,
            ...(type === 'PERSONAL' ? { subjectUserId: subject.trim() } : {}),
            scope,
          },
          { skipToast: true },
        ),
      );
      setTitle('');
      setPeriodLabel('');
      setIsCreateOpen(false);
      setListTypeFilter('ALL');
      if (page !== 1) {
        setPage(1);
      } else {
        await loadList(1);
      }
      await loadDetailAndVersions(created._id);
    });
  }

  async function saveComment() {
    if (!selected) return;
    const targetId = selected._id;
    await run(
      async () => {
        await axios.patch(
          `${base}/reports/${targetId}`,
          { revision: selected.revision, ownerComment: comment },
          { skipToast: true },
        );
        await Promise.all([loadDetailAndVersions(targetId), loadList(page)]);
      },
      { reloadReportIdOnConflict: targetId },
    );
  }

  /* Mục 65 / 67: chốt (DRAFT -> FINALIZED) và công bố (FINALIZED -> PUBLISHED). */
  async function transitionReport(action) {
    if (!selected) return;
    const targetId = selected._id;
    await run(
      async () => {
        await axios.post(
          `${base}/reports/${targetId}/${action === 'FINALIZE' ? 'finalize' : 'publish'}`,
          { revision: selected.revision },
          { skipToast: true },
        );
        setConfirmWorkflow(null);
        await Promise.all([loadDetailAndVersions(targetId), loadList(page)]);
      },
      { reloadReportIdOnConflict: targetId },
    );
  }

  /* Chia sẻ báo cáo cá nhân: gửi danh sách đầy đủ người được xem (rỗng = thu hồi hết). */
  async function saveViewerGrants(nextIds) {
    if (!selected) return;
    const targetId = selected._id;
    await run(
      async () => {
        await axios.put(
          `${base}/reports/${targetId}/viewers`,
          { revision: selected.revision, viewerIds: nextIds },
          { skipToast: true },
        );
        setShareDraft('');
        await loadDetailAndVersions(targetId);
      },
      { reloadReportIdOnConflict: targetId },
    );
  }

  /* Mục 64: nhận xét riêng cho từng thành viên (nội dung rỗng = xóa). */
  async function saveMemberComment(memberId) {
    if (!selected) return;
    const targetId = selected._id;
    await run(
      async () => {
        await axios.put(
          `${base}/reports/${targetId}/member-comments/${encodeURIComponent(memberId)}`,
          { revision: selected.revision, content: memberCommentDraft },
          { skipToast: true },
        );
        setEditingMemberId(null);
        setMemberCommentDraft('');
        await loadDetailAndVersions(targetId);
      },
      { reloadReportIdOnConflict: targetId },
    );
  }

  async function refreshDraftSnapshot() {
    if (!selected) return;
    const targetId = selected._id;
    await run(
      async () => {
        await axios.post(
          `${base}/reports/${targetId}/refresh`,
          { revision: selected.revision },
          { skipToast: true },
        );
        setConfirmRefresh(false);
        await Promise.all([loadDetailAndVersions(targetId), loadList(page)]);
      },
      { reloadReportIdOnConflict: targetId },
    );
  }

  async function createNextVersion() {
    if (!selected) return;
    const targetId = selected._id;
    await run(
      async () => {
        const latestKnownVersion = Math.max(
          latestSeriesVersion || 0,
          versions.reduce((max, item) => Math.max(max, item.version || 1), selected.version || 1),
        );
        const nextDoc = unwrap(
          await axios.post(
            `${base}/reports/${targetId}/versions`,
            { expectedLatestVersion: latestKnownVersion },
            { skipToast: true },
          ),
        );
        if (page !== 1) {
          setPage(1);
        } else {
          await loadList(1);
        }
        await loadDetailAndVersions(nextDoc._id);
      },
      { reloadReportIdOnConflict: targetId },
    );
  }

  async function removeDraft() {
    if (!selected) return;
    const deletedId = selected._id;
    const shouldStepBackPage = items.length <= 1 && page > 1;
    await run(
      async () => {
        await axios.delete(`${base}/reports/${deletedId}`, {
          params: { revision: selected.revision },
          skipToast: true,
        });
        detailReqSeqRef.current += 1;
        setSelected(null);
        setVersions([]);
        setLatestSeriesVersion(null);
        setComment('');
        setConfirmRefresh(false);
        if (shouldStepBackPage) {
          setPage((p) => Math.max(1, p - 1));
        } else {
          await loadList(page);
        }
      },
      { reloadReportIdOnConflict: deletedId },
    );
  }

  async function downloadExportFile(format) {
    if (!selected?._id || exportingFormat) return;
    setExportingFormat(format);
    setError('');
    setErrorCode(null);
    try {
      const response = await axios.get(`${base}/reports/${selected._id}/export`, {
        params: { format },
        responseType: 'blob',
        skipToast: true,
      });

      const disposition = response.headers?.['content-disposition'];
      const fallbackName = `bao-cao-${selected.type === 'PROJECT' ? 'du-an' : 'ca-nhan'}-v${selected.version || 1}.${format}`;
      const filename = parseFilenameFromDisposition(disposition, fallbackName);

      const blobUrl = window.URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (caught) {
      let parsedError = caught;
      if (caught instanceof Blob) {
        try {
          parsedError = JSON.parse(await caught.text());
        } catch {
          parsedError = { message: 'Không thể xuất tệp báo cáo.' };
        }
      }
      if (mountedRef.current) {
        setErrorCode(parsedError?.statusCode || null);
        setError(errorMessage(parsedError));
      }
    } finally {
      if (mountedRef.current) {
        setExportingFormat(null);
      }
    }
  }

  const filteredItems = useMemo(() => {
    if (listTypeFilter === 'ALL') return items;
    return items.filter((item) => item.type === listTypeFilter);
  }, [items, listTypeFilter]);

  const totalPages = Math.max(1, Math.ceil((total || items.length) / PAGE_LIMIT));
  const selectedOverview = selected?.snapshot?.overview ?? selected?.overview;
  const selectedByStatus = selectedOverview?.byStatus;
  const projectInsights = selected?.snapshot?.projectInsights;
  const projectSummary = projectInsights?.summary ?? selected?.projectSummary;
  const urgentTasks = projectInsights?.urgentTasks ?? [];
  const memberBreakdown = projectInsights?.memberBreakdown ?? [];
  const personalInsights = selected?.snapshot?.personalInsights;
  const snapshotTasks = useMemo(() => selected?.snapshot?.tasks ?? [], [selected]);
  const memberCommentById = useMemo(() => {
    const map = new Map();
    for (const c of selected?.memberComments ?? []) map.set(c.memberId, c);
    return map;
  }, [selected]);
  const hasTrace = useMemo(() => snapshotTasks.some((t) => t.trace), [snapshotTasks]);

  const rawTaskById = useMemo(() => {
    const map = new Map();
    for (const t of snapshotTasks) {
      map.set(t.id, t);
    }
    return map;
  }, [snapshotTasks]);

  useEffect(() => {
    if (!activeTaskModal) return undefined;
    const onKeyDown = (ev) => {
      if (ev.key === 'Escape') setActiveTaskModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTaskModal]);

  function openTaskRequirementsModal(taskItem) {
    const raw = rawTaskById.get(taskItem.taskId || taskItem.id) || {};
    setActiveTaskModal({
      taskId: taskItem.taskId || taskItem.id,
      title: taskItem.title || raw.title || null,
      assigneeId: taskItem.assigneeId || raw.assigneeId || selected?.subjectUserId || '',
      status: taskItem.status || raw.status || 'TODO',
      priority: taskItem.priority || raw.priority || 'NONE',
      dueAt:
        taskItem.effectiveDueAt ||
        taskItem.dueAt ||
        raw.approvedSubmission?.dueAt ||
        raw.currentSubmission?.dueAt ||
        raw.dueAt ||
        null,
      submittedAt:
        taskItem.submittedAt ||
        raw.approvedSubmission?.submittedAt ||
        raw.currentSubmission?.submittedAt ||
        null,
      approvedAt: taskItem.approvedAt || raw.approvedSubmission?.approvedAt || null,
      overdueDays: taskItem.overdueDays ?? null,
      overdueHours: taskItem.overdueHours ?? null,
      lateHours: taskItem.lateHours ?? null,
      taskScore: taskItem.taskScore ?? null,
      requirements: Array.isArray(taskItem.requirements)
        ? taskItem.requirements
        : Array.isArray(raw.requirements)
          ? raw.requirements
          : [],
      note: taskItem.note ?? raw.note ?? null,
    });
  }

  const selectedProgressSegments = selectedByStatus
    ? [
        { id: 'done', name: 'Đã duyệt hoàn thành', value: selectedByStatus.DONE || 0, color: '#10b981' },
        { id: 'review', name: 'Đã nộp · Chờ duyệt', value: selectedByStatus.IN_REVIEW || 0, color: '#8b5cf6' },
        { id: 'doing', name: 'Đang thực hiện', value: selectedByStatus.IN_PROGRESS || 0, color: '#3f76ff' },
        {
          id: 'todo',
          name: 'Chưa bắt đầu',
          value: (selectedByStatus.TODO || 0) + (selectedByStatus.BACKLOG || 0),
          color: '#64748b',
        },
      ]
    : null;

  const hasReportManage =
    hasProjectPermission(PROJECT_PERMISSION.REPORT_MANAGE) && !isProjectClosed;
  const hasReportRead = hasProjectPermission([
    PROJECT_PERMISSION.REPORT_READ,
    PROJECT_PERMISSION.REPORT_MANAGE,
  ]);
  const canCreate = permissions.includes('report.create') && hasReportManage;
  const canUpdate = permissions.includes('report.update') && hasReportManage;
  const canDelete = permissions.includes('report.delete') && hasReportManage;
  const canExport = permissions.includes('report.export') && hasReportRead;
  const canFinalize = permissions.includes('report.finalize') && hasReportManage;
  const canPublish = permissions.includes('report.publish') && hasReportManage;
  const canShare = permissions.includes('report.share') && hasReportManage;

  return (
    <div className="h-full w-full overflow-auto p-4 lg:p-6 space-y-6 bg-[#f8fafc] dark:bg-[#0c111d] print:p-0 print:bg-white">
      <datalist id="report-member-options">
        {memberOptions.map((id) => (
          <option key={id} value={id}>
            {formatSubjectName(id)}
          </option>
        ))}
      </datalist>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md border border-[#e2e8f0] bg-white text-[#64748b] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] flex items-center justify-center shrink-0"><svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 2.75h5.25L12 5.5v7.75H4z" /><path d="M9 2.75V5.5h3M6 8.5h4M6 10.75h2.5" /></svg></span>
            <h1 className="text-lg font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Báo cáo dự án & Đóng góp cá nhân
            </h1>
          </div>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
            Tách biệt báo cáo điều phối cấp dự án và báo cáo kỷ luật thực thi cá nhân, hỗ trợ quản lý phiên bản và kết xuất Excel / CSV / PDF
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await loadList(page);
                if (selected?._id) {
                  await loadDetailAndVersions(selected._id);
                }
              })
            }
            className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors disabled:opacity-50"
          >
            {busy ? 'Đang tải...' : '↻ Tải lại'}
          </button>

          {canCreate && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setIsCreateOpen((prev) => !prev)}
              className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors shrink-0 disabled:opacity-50"
            >
              <span>{isCreateOpen ? 'Đóng biểu mẫu' : '+ Tạo báo cáo'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Explicit demo-analytics scope notice */}
      <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] px-4 py-3 text-xs text-[#334155] dark:text-[#cbd5e1] flex items-start gap-2.5 print:hidden">
        <span className="mt-0.5 text-sm shrink-0">ℹ️</span>
        <div>
          <span className="font-semibold">Môi trường tích hợp thử nghiệm ({projectId}):</span>{' '}
          Báo cáo được lưu thật vào cơ sở dữ liệu MongoDB từ bộ công việc mẫu của backend; đây chưa phải dữ liệu của dự án đang chọn trên thanh điều hướng bên trái.
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] px-4 py-3 text-xs text-[#64748b] dark:text-[#94a3b8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 print:hidden"
        >
          <span className="font-medium">{error}</span>
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
            {(!errorCode || errorCode >= 500) && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await loadList(page);
                    if (selected?._id) {
                      await loadDetailAndVersions(selected._id);
                    }
                  })
                }
                className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer disabled:opacity-50"
              >
                Thử lại
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setError('');
                setErrorCode(null);
              }}
              className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] bg-white/80 dark:bg-[#131b2e] text-xs font-medium text-[#64748b] dark:text-[#94a3b8] hover:bg-white cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Create Report Panel */}
      {canCreate && isCreateOpen && (
        <form
          onSubmit={create}
          className="p-5 rounded-xl border border-[#e2e8f0] bg-white dark:bg-[#131b2e] shadow-md space-y-4 print:hidden"
        >
          <div className="flex items-center justify-between border-b border-[#f1f5f9] dark:border-[#1e293b] pb-3">
            <div>
              <div className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                Tạo báo cáo bản nháp mới (Phiên bản v1)
              </div>
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                Chọn loại báo cáo phù hợp: Tổng thể dự án (phân tích điều phối & khối lượng đội nhóm) hoặc Cá nhân (kỷ luật hạn chót & điểm từng đầu việc).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4">
              <label className="text-[11px] font-semibold text-[#475569] dark:text-[#cbd5e1] block mb-1">
                Loại báo cáo
              </label>
              <PlaneDropdown
                value={type}
                onChange={setType}
                variant="select"
                showSearch={false}
                dropdownWidth="w-full min-w-[260px]"
                triggerClassName="h-8 py-1 rounded-lg"
                options={[
                  {
                    value: 'PROJECT',
                    label: 'Tổng thể dự án (Điều phối & phân bổ thành viên)',
                    badge: 'PROJECT',
                  },
                  {
                    value: 'PERSONAL',
                    label: 'Đóng góp cá nhân (Đúng hạn & điểm từng việc)',
                    badge: 'PERSONAL',
                  },
                ]}
              />
            </div>

            <div className={type === 'PERSONAL' ? 'md:col-span-4' : 'md:col-span-8'}>
              <label className="text-[11px] font-semibold text-[#475569] dark:text-[#cbd5e1] block mb-1">
                Tiêu đề báo cáo
              </label>
              <input
                type="text"
                required
                maxLength={160}
                placeholder={
                  type === 'PROJECT'
                    ? 'VD: Báo cáo tiến độ tổng thể đợt 1...'
                    : 'VD: Báo cáo đóng góp cá nhân đợt 1...'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
              />
            </div>

            {type === 'PERSONAL' && (
              <div className="md:col-span-4">
                <label className="text-[11px] font-semibold text-[#475569] dark:text-[#cbd5e1] block mb-1">
                  Thành viên được thống kê
                </label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  list="report-member-options"
                  maxLength={120}
                  placeholder="Chọn hoặc nhập mã thành viên"
                  className="w-full h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4">
              <label className="text-[11px] font-semibold text-[#475569] dark:text-[#cbd5e1] block mb-1">
                Phạm vi thời gian
              </label>
              <PlaneDropdown
                value={scopeMode}
                onChange={setScopeMode}
                variant="select"
                showSearch={false}
                dropdownWidth="w-full min-w-[220px]"
                triggerClassName="h-8 py-1 rounded-lg"
                options={[
                  { value: 'ALL', label: 'Toàn bộ công việc hiện có' },
                  { value: 'DATE_RANGE', label: 'Theo khoảng ngày (giờ Việt Nam)' },
                ]}
              />
            </div>

            {scopeMode === 'DATE_RANGE' && (
              <>
                <div className="md:col-span-4">
                  <label className="text-[11px] font-semibold text-[#475569] dark:text-[#cbd5e1] block mb-1">
                    Tiêu chí lọc thời gian
                  </label>
                  <PlaneDropdown
                    value={dateBasis}
                    onChange={setDateBasis}
                    variant="select"
                    showSearch={false}
                    dropdownWidth="w-full min-w-[240px]"
                    triggerClassName="h-8 py-1 rounded-lg"
                    options={[
                      { value: 'CREATED_AT', label: 'Ngày tạo công việc' },
                      { value: 'SUBMITTED_AT', label: 'Ngày nộp bài (đã duyệt / chờ duyệt)' },
                      { value: 'APPROVED_AT', label: 'Ngày trưởng nhóm duyệt hoàn thành' },
                    ]}
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="text-[11px] font-semibold text-[#475569] dark:text-[#cbd5e1] block mb-1">
                    Tên đợt báo cáo (tùy chọn)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="VD: Đợt 1 - Giữa kỳ"
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    className="w-full h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                  />
                </div>
              </>
            )}
          </div>

          {scopeMode === 'DATE_RANGE' && (
            <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#f8fafc] dark:bg-[#0c111d] p-3 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-medium text-[#64748b] dark:text-[#94a3b8] block mb-1">
                    Từ ngày (00:00 giờ VN)
                  </label>
                  <PlaneDatePicker
                    ariaLabel="Từ ngày"
                    clearable={false}
                    value={fromDate}
                    onChange={setFromDate}
                    className="w-full"
                    triggerClassName="h-8 py-1.5 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-medium text-[#64748b] dark:text-[#94a3b8] block mb-1">
                    Đến hết ngày (23:59 giờ VN)
                  </label>
                  <PlaneDatePicker
                    ariaLabel="Đến hết ngày"
                    clearable={false}
                    value={toDate}
                    onChange={setToDate}
                    align="right"
                    className="w-full"
                    triggerClassName="h-8 py-1.5 rounded-lg"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                Áp dụng múi giờ Việt Nam (UTC+7), tính trọn ngày kết thúc. Tên đợt là thông tin ghi chú đi kèm báo cáo, chưa đồng bộ danh mục đợt từ phân hệ Không gian làm việc.
              </p>
              {invalidDateRange && (
                <p className="text-[11px] font-medium text-[#ef4444]">
                  Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => setIsCreateOpen(false)}
              className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-medium text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busy || !title.trim() || invalidDateRange}
              className="px-3.5 py-1.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
            >
              {busy ? 'Đang tạo...' : 'Tạo bản nháp'}
            </button>
          </div>
        </form>
      )}

      {!permissions.length && !busy && !initialLoading && !error && (
        <div className="rounded-xl border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] p-6 text-center space-y-1">
          <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc]">
            Chưa có quyền truy cập báo cáo trên dự án này
          </p>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
            Vui lòng kiểm tra trạng thái đăng nhập và cấu hình dịch vụ Báo cáo; hệ thống không hiển thị dữ liệu giả khi thiếu quyền.
          </p>
        </div>
      )}

      {/* Main Master-Detail Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Report List Column */}
        <section className="lg:col-span-4 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col justify-between print:hidden">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                Danh sách báo cáo
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#f1f5f9] text-[#475569] dark:bg-[#1e293b] dark:text-[#94a3b8]">
                {total} báo cáo
              </span>
            </div>

            {/* Type filter tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 mb-3.5 rounded-lg bg-[#f1f5f9] dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b]">
              {[
                { key: 'ALL', label: `Tất cả (${items.length})` },
                {
                  key: 'PROJECT',
                  label: `Dự án (${items.filter((i) => i.type === 'PROJECT').length})`,
                },
                {
                  key: 'PERSONAL',
                  label: `Cá nhân (${items.filter((i) => i.type === 'PERSONAL').length})`,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setListTypeFilter(tab.key)}
                  className={`py-1 px-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    listTypeFilter === tab.key
                      ? 'bg-white text-[#3f76ff] shadow-2xs dark:bg-[#1e293b] dark:text-[#3f76ff]'
                      : 'text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {initialLoading ? (
              <div className="space-y-2.5 py-2" aria-busy="true">
                {[1, 2, 3].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="h-20 rounded-lg border border-[#f1f5f9] dark:border-[#1e293b] bg-[#f8fafc] dark:bg-[#0c111d] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredItems.length > 0 ? (
              <div className="space-y-2.5">
                {filteredItems.map((r) => {
                  const isSelected = selected?._id === r._id;
                  const createdLabel = formatVietnameseDateTime(r.createdAt);
                  return (
                    <button
                      key={r._id}
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => loadDetailAndVersions(r._id))}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer disabled:opacity-60 ${
                        isSelected
                          ? 'border-[#3f76ff] bg-[#f8fafc] dark:border-[#3f76ff] dark:bg-[#1e293b]/80'
                          : 'border-[#e2e8f0] bg-[#fbfcfd] hover:border-[#cbd5e1] dark:border-[#1e293b] dark:bg-[#0c111d] dark:hover:border-[#334155]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] leading-snug">
                          {r.title}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#f8fafc] text-[#3f76ff] dark:bg-[#1e293b] dark:text-[#3f76ff]">
                            v{r.version || 1}
                          </span>
                          {getStatusBadge(r.status)}
                        </div>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            r.type === 'PROJECT'
                              ? 'bg-[#f1f5f9] text-[#64748b] dark:bg-[#131b2e] dark:text-[#94a3b8]'
                              : 'bg-[#f1f5f9] text-[#64748b] dark:bg-[#131b2e] dark:text-[#94a3b8]'
                          }`}
                        >
                          {r.type === 'PROJECT'
                            ? REPORT_TYPE_LABELS.PROJECT
                            : `${REPORT_TYPE_LABELS.PERSONAL}: ${formatSubjectName(r.subjectUserId)}`}
                        </span>
                        <span className="text-[#64748b] dark:text-[#94a3b8]">
                          Lưu #{r.revision}
                          {createdLabel ? ` · ${createdLabel}` : ''}
                        </span>
                      </div>

                      <div className="mt-1 text-[11px] text-[#64748b] dark:text-[#64748b] truncate">
                        Phạm vi: {formatScopeSummary(r.snapshot)}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              permissions.length > 0 && (
                <div className="rounded-lg border border-dashed border-[#cbd5e1] dark:border-[#334155] bg-[#fbfcfd] dark:bg-[#0c111d] p-6 text-center space-y-2.5">
                  <p className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                    {items.length > 0
                      ? 'Không có báo cáo thuộc nhóm lọc này'
                      : 'Chưa có báo cáo nào ở trang này'}
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    Hãy tạo báo cáo bản nháp đầu tiên để lưu mốc tiến độ của dự án hoặc từng thành viên.
                  </p>
                  {canCreate && !isCreateOpen && (
                    <button
                      type="button"
                      onClick={() => setIsCreateOpen(true)}
                      className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      + Tạo báo cáo mới
                    </button>
                  )}
                </div>
              )
            )}
          </div>

          {/* Pagination Footer */}
          <div className="mt-4 pt-3 border-t border-[#f1f5f9] dark:border-[#1e293b] flex items-center justify-between text-xs text-[#64748b] dark:text-[#94a3b8]">
            <span>
              Trang <strong className="text-[#0f172a] dark:text-[#f8fafc]">{page}</strong> /{' '}
              {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy || page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] text-xs font-medium text-[#0f172a] dark:text-[#f8fafc] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={busy || (total ? page * PAGE_LIMIT >= total : items.length < PAGE_LIMIT)}
                onClick={() => setPage((p) => p + 1)}
                className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] text-xs font-medium text-[#0f172a] dark:text-[#f8fafc] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Sau
              </button>
            </div>
          </div>
        </section>

        {/* Report Detail Column */}
        <section ref={reportPanelRef} tabIndex={-1}
          role={reportExpanded ? 'dialog' : undefined}
          aria-modal={reportExpanded || undefined}
          aria-label="Chi tiết báo cáo"
          onKeyDown={(event) => {
            if (!reportExpanded || activeTaskModal) return;
            if (event.key === 'Escape') setReportExpanded(false);
            if (event.key === 'Tab') {
              const nodes = [...reportPanelRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]')].filter(el => el.getClientRects().length);
              const first = nodes[0], last = nodes[nodes.length - 1];
              if (event.shiftKey && (document.activeElement === first || document.activeElement === reportPanelRef.current)) { event.preventDefault(); last?.focus(); }
              else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
            }
          }}
          className={reportExpanded ? 'fixed inset-3 z-40 overflow-y-auto rounded-xl bg-white dark:bg-[#131b2e] shadow-2xl ring-[100vmax] ring-black/40 print:static print:ring-0' : 'lg:col-span-8 print:col-span-12'}>
          {selected ? (
            <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] space-y-5 print:border-0 print:shadow-none">
              <div className="flex justify-end print:hidden">
                <button type="button" onClick={() => setReportExpanded(!reportExpanded)} className="rounded-lg border px-3 py-2 text-sm text-[#3f76ff]">
                  {reportExpanded ? 'Đóng khung xem lớn' : 'Mở khung xem báo cáo'}
                </button>
              </div>
              {/* Detail Header & Export Toolbar */}
              <div className="flex flex-col gap-3 pb-4 border-b border-[#f1f5f9] dark:border-[#1e293b]">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                          selected.type === 'PROJECT'
                            ? 'bg-[#f1f5f9] text-[#64748b] dark:bg-[#131b2e] dark:text-[#94a3b8]'
                            : 'bg-[#f1f5f9] text-[#64748b] dark:bg-[#131b2e] dark:text-[#94a3b8]'
                        }`}
                      >
                        {selected.type === 'PROJECT' ? 'Báo cáo dự án' : 'Báo cáo cá nhân'}
                      </span>
                      <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                        {selected.title}
                      </h2>
                      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#f8fafc] text-[#3f76ff] dark:bg-[#1e293b] dark:text-[#3f76ff]">
                        Phiên bản v{selected.version || 1}
                      </span>
                      {getStatusBadge(selected.status)}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748b] dark:text-[#94a3b8]">
                      {selected.type === 'PERSONAL' && (
                        <>
                          <span>
                            Thành viên:{' '}
                            <strong className="font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                              {formatSubjectName(selected.subjectUserId)}
                            </strong>
                          </span>
                          <span>·</span>
                        </>
                      )}
                      {selected.revision !== undefined && (
                        <>
                          <span>Lần lưu nháp #{selected.revision}</span>
                          <span>·</span>
                        </>
                      )}
                      {selected.snapshot?.dataSource && (
                        <>
                          <span>
                            Nguồn:{' '}
                            {DATA_SOURCE_LABELS[selected.snapshot.dataSource] ||
                              selected.snapshot.dataSource}
                          </span>
                          <span>·</span>
                        </>
                      )}
                      {selected.aiStatus && (
                        <span>{AI_STATUS_LABELS[selected.aiStatus] || selected.aiStatus}</span>
                      )}
                    </div>

                    <p className="text-xs text-[#475569] dark:text-[#cbd5e1]">
                      Phạm vi kỳ báo cáo:{' '}
                      <span className="font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                        {formatScopeSummary(selected.snapshot ?? selected)}
                      </span>
                      {selectedOverview?.computedAt
                        ? ` · Chụp lúc: ${formatVietnameseDateTime(selectedOverview.computedAt)}`
                        : ''}
                      {selected.lastRefreshedAt
                        ? ` · Làm mới: ${formatVietnameseDateTime(selected.lastRefreshedAt)}`
                        : ''}
                      {selected.finalizedAt
                        ? ` · Chốt lúc: ${formatVietnameseDateTime(selected.finalizedAt)}`
                        : ''}
                      {selected.publishedAt
                        ? ` · Công bố lúc: ${formatVietnameseDateTime(selected.publishedAt)}`
                        : ''}
                    </p>
                  </div>

                  {canCreate && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={createNextVersion}
                      className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] hover:border-[#3f76ff] hover:text-[#3f76ff] cursor-pointer transition-colors shrink-0 self-start disabled:opacity-50 print:hidden"
                    >
                      + Tạo phiên bản mới
                    </button>
                  )}
                </div>

                {/* Export Bar (Excel .xlsx, CSV .csv, PDF .pdf & Browser Print) */}
                {canExport && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#f8fafc] dark:border-[#1e293b]/70 print:hidden">
                    <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8]">
                      Kết xuất báo cáo theo phân quyền hiện tại:
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={Boolean(exportingFormat)}
                        onClick={() => downloadExportFile('xlsx')}
                        className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] text-[11px] font-semibold text-[#64748b] dark:text-[#10b981] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {exportingFormat === 'xlsx' ? 'Đang xuất Excel...' : 'Xuất Excel (.xlsx)'}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(exportingFormat)}
                        onClick={() => downloadExportFile('csv')}
                        className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-[11px] font-semibold text-[#334155] dark:text-[#cbd5e1] hover:border-[#3f76ff] cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {exportingFormat === 'csv' ? 'Đang xuất CSV...' : 'Xuất CSV (.csv)'}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(exportingFormat)}
                        onClick={() => downloadExportFile('pdf')}
                        className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {exportingFormat === 'pdf' ? 'Đang tạo PDF...' : 'Tải PDF (.pdf)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] text-[11px] font-medium text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc] cursor-pointer transition-colors"
                      >
                        In trang PDF
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Missing Timestamp Basis Data Quality Notice */}
              {selected.snapshot?.dataQuality?.excludedByMissingBasisCount > 0 && (
                <div
                  role="status"
                  className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] p-3 text-xs text-[#334155] dark:text-[#cbd5e1]"
                >
                  Lưu ý độ đầy đủ dữ liệu: Có{' '}
                  <strong>{selected.snapshot.dataQuality.excludedByMissingBasisCount}</strong> công việc không có mốc thời gian tương ứng trong nguồn dữ liệu nên không đưa vào khoảng ngày này (hệ thống không tự gán ngày giả).
                </div>
              )}

              {/* Board Source Data Quality Notice (task bị loại khi đọc dữ liệu thật) */}
              {(selected.snapshot?.dataQuality?.sourceExcludedCount > 0 ||
                selected.snapshot?.dataQuality?.dueHistoryUnavailable ||
                selected.snapshot?.dataQuality?.traceUnavailable) && (
                <div
                  role="status"
                  className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] p-3 text-xs text-[#334155] dark:text-[#cbd5e1] space-y-1.5"
                >
                  {selected.snapshot.dataQuality.sourceExcludedCount > 0 && (
                    <div>
                      <p>
                        Lưu ý dữ liệu nguồn: Có{' '}
                        <strong>{selected.snapshot.dataQuality.sourceExcludedCount}</strong> công việc không đưa vào
                        báo cáo vì chưa đủ điều kiện tính:
                      </p>
                      <ul className="mt-1 list-disc pl-5">
                        {Object.entries(
                          (selected.snapshot.dataQuality.sourceExcludedTasks || []).reduce((acc, item) => {
                            acc[item.reason] = (acc[item.reason] || 0) + 1;
                            return acc;
                          }, {}),
                        ).map(([reason, count]) => (
                          <li key={reason}>
                            {SOURCE_EXCLUSION_LABELS[reason] || reason}: <strong>{count}</strong>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selected.snapshot.dataQuality.traceUnavailable && (
                    <p>
                      Không đọc được dữ liệu bấm giờ / minh chứng lúc chụp số liệu, nên cột thời gian ghi nhận và minh
                      chứng để trống (không tự điền 0).
                    </p>
                  )}
                  {selected.snapshot.dataQuality.dueHistoryUnavailable && (
                    <p>
                      Hạn nộp được tính theo hạn hiện tại của công việc (Board chưa lưu lịch sử gia hạn), nên nếu công
                      việc đã được gia hạn thì kết quả đúng hạn/trễ hạn có thể thay đổi.
                    </p>
                  )}
                </div>
              )}

              {/* ===================================================================== */}
              {/* SEPARATED VIEW 1: PROJECT REPORT (Báo cáo Tổng thể Dự án)             */}
              {/* ===================================================================== */}
              {selected.type === 'PROJECT' ? (
                <div className="space-y-4">
                  {/* Top 5 Project KPI Cards (including explicit Tỷ lệ hoàn thành vs Tỷ lệ đúng hạn) */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3">
                      <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block">
                        Tổng việc hiệu lực
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#0f172a] dark:text-[#f8fafc] block">
                        {selectedOverview?.total ?? 0}
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3">
                      <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block">
                        Đã được duyệt (Done)
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#10b981] block">
                        {selectedOverview?.done ?? 0}
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3">
                      <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block">
                        Tỷ lệ hoàn thành
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#3f76ff] block">
                        {selectedOverview?.completionRate ?? 0}%
                      </span>
                      <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mt-0.5">
                        Đã duyệt / Tổng việc
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] p-3">
                      <span className="text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] block">
                        Tỷ lệ đúng hạn
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#10b981] dark:text-[#10b981] block">
                        {projectSummary?.onTimeRateAmongScored !== null &&
                        projectSummary?.onTimeRateAmongScored !== undefined
                          ? `${projectSummary.onTimeRateAmongScored}%`
                          : 'Chưa có'}
                      </span>
                      <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mt-0.5">
                        Đúng hạn / Việc đã duyệt
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3 col-span-2 sm:col-span-1">
                      <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block">
                        Thành viên nhận việc
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#0f172a] dark:text-[#f8fafc] block">
                        {projectSummary?.activeAssigneeCount ?? memberBreakdown.length ?? 0}
                      </span>
                    </div>
                  </div>

                  {/* Status Distribution Progress Bar */}
                  {selectedProgressSegments && (selectedOverview?.total ?? 0) > 0 && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] px-3.5 py-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                        <span>Tiến độ chung & cơ cấu trạng thái dự án</span>
                        <span className="text-[#64748b] dark:text-[#94a3b8] font-normal">
                          Tách riêng đang làm và đã nộp chờ duyệt
                        </span>
                      </div>
                      <SegmentedProgress data={selectedProgressSegments} size="sm" />
                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                          Đã duyệt: <strong>{selectedByStatus.DONE || 0}</strong>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#8b5cf6]" />
                          Chờ duyệt: <strong>{selectedByStatus.IN_REVIEW || 0}</strong>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#3f76ff]" />
                          Đang thực hiện: <strong>{selectedByStatus.IN_PROGRESS || 0}</strong>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#64748b]" />
                          Chưa bắt đầu:{' '}
                          <strong>{(selectedByStatus.TODO || 0) + (selectedByStatus.BACKLOG || 0)}</strong>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Project Delivery & Bottleneck Split */}
                  {projectSummary && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-4 space-y-3">
                      <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                        Phân tích chất lượng tiến độ & điểm nghẽn điều phối
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                        <div className="rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] p-2.5">
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] block">
                            Hoàn thành đúng hạn
                          </span>
                          <span className="text-base font-bold text-[#10b981] dark:text-[#10b981]">
                            {projectSummary.approvedOnTimeCount}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] p-2.5">
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] block">
                            Hoàn thành nhưng nộp trễ
                          </span>
                          <span className="text-base font-bold text-[#F59E0B] dark:text-[#F59E0B]">
                            {projectSummary.approvedLateCount}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] p-2.5">
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] block">
                            Đang quá hạn chưa nộp
                          </span>
                          <span className="text-base font-bold text-[#ef4444] dark:text-[#ef4444]">
                            {projectSummary.overdueUnsubmittedCount}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] p-2.5">
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] block">
                            Sắp đến hạn (≤ 72h)
                          </span>
                          <span className="text-base font-bold text-[#F59E0B] dark:text-[#F59E0B]">
                            {projectSummary.dueSoonCount ?? 0}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] p-2.5 col-span-2 sm:col-span-1">
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] block">
                            Đang chờ Owner duyệt
                          </span>
                          <span className="text-base font-bold text-[#0f172a] dark:text-[#94a3b8]">
                            {projectSummary.awaitingReviewCount}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-[11px] text-[#475569] dark:text-[#cbd5e1]">
                        <div className="rounded-md bg-white dark:bg-[#131b2e] border border-[#e2e8f0] dark:border-[#1e293b] px-3 py-2 flex items-center justify-between">
                          <span>TB thời gian xử lý (từ tạo → nộp):</span>
                          <strong className="text-[#0f172a] dark:text-[#f8fafc]">
                            {formatHours(projectSummary.averageProcessingHours)}
                          </strong>
                        </div>
                        <div className="rounded-md bg-white dark:bg-[#131b2e] border border-[#e2e8f0] dark:border-[#1e293b] px-3 py-2 flex items-center justify-between">
                          <span>TB thời gian chờ duyệt (từ nộp → duyệt):</span>
                          <strong className="text-[#0f172a] dark:text-[#f8fafc]">
                            {formatHours(projectSummary.averageReviewWaitHours)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* NEW: Urgent Actionable Tasks Panel (Overdue & Due Soon + Delay Days + Priority + Assignee + Requirements Modal) */}
                  {projectInsights && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#ef4444]">
                            Cần xử lý ngay ({urgentTasks.length})
                          </span>
                          <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                            Công việc quá hạn & sắp hết hạn
                          </h3>
                        </div>
                        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          Nhấn vào công việc để xem yêu cầu bổ sung & ghi chú
                        </span>
                      </div>

                      {urgentTasks.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-[#e2e8f0] dark:border-[#1e293b] text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                                <th className="py-2 pr-2 font-semibold">Công việc</th>
                                <th className="py-2 px-2 font-semibold">Tình trạng</th>
                                <th className="py-2 px-2 font-semibold text-right">Số ngày trễ / Còn lại</th>
                                <th className="py-2 px-2 font-semibold">Mức ưu tiên</th>
                                <th className="py-2 px-2 font-semibold">Người phụ trách</th>
                                <th className="py-2 pl-2 font-semibold text-right">Yêu cầu thêm</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
                              {urgentTasks.map((u) => {
                                const prioMeta =
                                  TASK_PRIORITY_META[u.priority] || TASK_PRIORITY_META.NONE;
                                const reqCount = Array.isArray(u.requirements)
                                  ? u.requirements.length
                                  : 0;
                                return (
                                  <tr key={u.taskId} className="text-[#0f172a] dark:text-[#f8fafc]">
                                    <td className="py-2.5 pr-2">
                                      <div className="font-mono font-semibold text-[11px]">
                                        {u.taskId}
                                      </div>
                                      {u.title && (
                                        <div className="text-[11px] text-[#475569] dark:text-[#cbd5e1]">
                                          {u.title}
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-2">
                                      <span
                                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                                          u.urgencyType === 'OVERDUE'
                                            ? 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#ef4444]'
                                            : 'border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#F97316]'
                                        }`}
                                      >
                                        {u.urgencyType === 'OVERDUE'
                                          ? 'Quá hạn chưa nộp'
                                          : 'Sắp hết hạn'}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-2 text-right font-bold">
                                      {u.urgencyType === 'OVERDUE' ? (
                                        <span className="text-[#ef4444] dark:text-[#ef4444]">
                                          Trễ {formatOverdue(u.overdueHours)}
                                        </span>
                                      ) : (
                                        <span className="text-[#F59E0B] dark:text-[#F59E0B]">
                                          Còn {u.remainingHours}h
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-2">
                                      <span
                                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${prioMeta.className}`}
                                      >
                                        {prioMeta.label}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-2 text-[11px]">
                                      {formatSubjectName(u.assigneeId)}
                                    </td>
                                    <td className="py-2.5 pl-2 text-right">
                                      <button
                                        type="button"
                                        onClick={() => openTaskRequirementsModal(u)}
                                        className="px-2.5 py-1 rounded-md border border-[#e2e8f0] bg-[#f8fafc] dark:bg-[#1e293b] text-[11px] font-semibold text-[#3f76ff] dark:text-[#3f76ff] hover:bg-[#f1f5f9] cursor-pointer transition-colors"
                                      >
                                        {reqCount > 0
                                          ? `${reqCount} yêu cầu`
                                          : 'Xem chi tiết'}
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                          Không có công việc quá hạn hoặc sắp chạm hạn trong vòng 72 giờ tại thời điểm chụp.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Member Workload & Progress Breakdown Table (visible to authorized readers) */}
                  {memberBreakdown.length > 0 && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                          Phân bổ khối lượng & tiến độ theo thành viên ({memberBreakdown.length})
                        </h3>
                        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          Tự động ẩn khi công bố công khai
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#e2e8f0] dark:border-[#1e293b] text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                              <th className="py-2 pr-3 font-semibold">Thành viên</th>
                              <th className="py-2 px-2 font-semibold text-right">Giao</th>
                              <th className="py-2 px-2 font-semibold text-right">Đã duyệt</th>
                              <th className="py-2 px-2 font-semibold text-right">Đúng hạn / Trễ</th>
                              <th className="py-2 px-2 font-semibold text-right">Chờ duyệt</th>
                              <th className="py-2 px-2 font-semibold text-right">Đang làm</th>
                              <th className="py-2 px-2 font-semibold text-right">Quá hạn</th>
                              <th className="py-2 px-2 font-semibold text-right">Hoàn thành</th>
                              {hasTrace && <th className="py-2 pl-3 font-semibold text-right">Bấm giờ · Minh chứng</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
                            {memberBreakdown.map((m) => (
                              <tr key={m.assigneeId} className="text-[#0f172a] dark:text-[#f8fafc]">
                                <td className="py-2.5 pr-3 font-semibold">
                                  {formatSubjectName(m.assigneeId)}
                                </td>
                                <td className="py-2.5 px-2 text-right">{m.totalAssigned}</td>
                                <td className="py-2.5 px-2 text-right font-semibold text-[#10b981]">
                                  {m.doneCount}
                                </td>
                                <td className="py-2.5 px-2 text-right text-[11px]">
                                  <span className="text-[#10b981] dark:text-[#10b981] font-semibold">
                                    {m.approvedOnTimeCount}
                                  </span>
                                  {' / '}
                                  <span className="text-[#F59E0B] dark:text-[#F59E0B] font-semibold">
                                    {m.approvedLateCount}
                                  </span>
                                </td>
                                <td className="py-2.5 px-2 text-right">{m.awaitingReviewCount}</td>
                                <td className="py-2.5 px-2 text-right">{m.inProgressCount}</td>
                                <td className="py-2.5 px-2 text-right font-semibold text-[#ef4444] dark:text-[#ef4444]">
                                  {m.overdueUnsubmittedCount}
                                </td>
                                <td className="py-2.5 px-2 text-right font-bold text-[#3f76ff]">
                                  {m.completionRate}%
                                </td>
                                {hasTrace && (
                                  <td className="py-2.5 pl-3 text-right text-[11px]">
                                    <TraceCell trace={sumTrace(snapshotTasks.filter((t) => !t.cancelled && t.assigneeId === m.assigneeId))} />
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Mục 64: Nhận xét của Owner theo từng thành viên */}
                  {memberBreakdown.length > 0 && Array.isArray(selected.memberComments) && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                          Nhận xét theo thành viên ({memberCommentById.size}/{memberBreakdown.length})
                        </h3>
                        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          Khi công bố, mỗi thành viên chỉ thấy nhận xét của chính mình
                        </span>
                      </div>
                      <ul className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
                        {memberBreakdown.map((m) => {
                          const c = memberCommentById.get(m.assigneeId);
                          const editing = editingMemberId === m.assigneeId;
                          const editable = selected.status === 'DRAFT' && canUpdate;
                          return (
                            <li key={m.assigneeId} className="py-2.5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                                  {formatSubjectName(m.assigneeId)}
                                </span>
                                {editable && !editing && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setEditingMemberId(m.assigneeId);
                                      setMemberCommentDraft(c?.content ?? '');
                                    }}
                                    className="text-[11px] font-semibold text-[#3f76ff] hover:underline cursor-pointer disabled:opacity-50 print:hidden"
                                  >
                                    {c ? 'Sửa nhận xét' : 'Thêm nhận xét'}
                                  </button>
                                )}
                              </div>
                              {editing ? (
                                <div className="space-y-2 print:hidden">
                                  <textarea
                                    aria-label={`Nhận xét cho ${formatSubjectName(m.assigneeId)}`}
                                    value={memberCommentDraft}
                                    onChange={(e) => setMemberCommentDraft(e.target.value)}
                                    maxLength={4000}
                                    rows={3}
                                    placeholder="Điểm mạnh, điểm cần cải thiện, mức độ chủ động... (để trống rồi lưu = xóa nhận xét)"
                                    className="w-full p-2.5 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                                  />
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => saveMemberComment(m.assigneeId)}
                                      className="h-7 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      Lưu
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => setEditingMemberId(null)}
                                      className="h-7 px-3 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] text-[11px] font-medium text-[#334155] dark:text-[#cbd5e1] cursor-pointer disabled:opacity-50"
                                    >
                                      Hủy
                                    </button>
                                  </div>
                                </div>
                              ) : c ? (
                                <p className="text-xs leading-relaxed text-[#334155] dark:text-[#cbd5e1] whitespace-pre-line">
                                  {c.content}
                                  <span className="block text-[10px] text-[#94a3b8] mt-0.5">
                                    Cập nhật {formatVietnameseDateTime(c.updatedAt)}
                                  </span>
                                </p>
                              ) : (
                                <p className="text-[11px] text-[#94a3b8]">Chưa có nhận xét.</p>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* Collapsible Project Task Traceability */}
                  {snapshotTasks.length > 0 && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                          Truy vết nguồn số liệu ({snapshotTasks.length} công việc trong snapshot)
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowProjectTaskTrace((v) => !v)}
                          className="text-xs font-semibold text-[#3f76ff] hover:underline cursor-pointer print:hidden"
                        >
                          {showProjectTaskTrace ? 'Thu gọn bảng truy vết' : 'Xem chi tiết từng công việc'}
                        </button>
                      </div>

                      {showProjectTaskTrace && (
                        <div className="overflow-x-auto pt-1">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-[#e2e8f0] dark:border-[#1e293b] text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                                <th className="py-2 pr-2 font-semibold">Công việc</th>
                                <th className="py-2 px-2 font-semibold">Ưu tiên</th>
                                <th className="py-2 px-2 font-semibold">Người phụ trách</th>
                                <th className="py-2 px-2 font-semibold">Trạng thái</th>
                                <th className="py-2 px-2 font-semibold">Hạn áp dụng</th>
                                {hasTrace && <th className="py-2 px-2 font-semibold">Bấm giờ · Minh chứng</th>}
                                <th className="py-2 pl-2 font-semibold text-right">Yêu cầu thêm</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
                              {snapshotTasks.map((t) => {
                                const stMeta = TASK_STATUS_META[t.status] || {
                                  label: t.status,
                                  className: "border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#94a3b8]",
                                };
                                const prioMeta =
                                  TASK_PRIORITY_META[t.priority || 'NONE'] ||
                                  TASK_PRIORITY_META.NONE;
                                const dueIso =
                                  t.approvedSubmission?.dueAt ||
                                  t.currentSubmission?.dueAt ||
                                  t.dueAt;
                                const reqCount = Array.isArray(t.requirements)
                                  ? t.requirements.length
                                  : 0;
                                return (
                                  <tr key={t.id} className="text-[#0f172a] dark:text-[#f8fafc]">
                                    <td className="py-2 pr-2">
                                      <div className="font-mono font-semibold text-[11px]">
                                        {t.id}
                                      </div>
                                      {t.title && (
                                        <div className="text-[11px] text-[#475569] dark:text-[#cbd5e1]">
                                          {t.title}
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2 px-2">
                                      <span
                                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${prioMeta.className}`}
                                      >
                                        {prioMeta.label}
                                      </span>
                                    </td>
                                    <td className="py-2 px-2 text-[11px]">
                                      {formatSubjectName(t.assigneeId)}
                                    </td>
                                    <td className="py-2 px-2">
                                      <span
                                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${stMeta.className}`}
                                      >
                                        {stMeta.label}
                                      </span>
                                    </td>
                                    <td className="py-2 px-2 text-[11px] text-[#475569] dark:text-[#cbd5e1]">
                                      {formatVietnameseDateTime(dueIso) || '—'}
                                    </td>
                                    {hasTrace && (
                                      <td className="py-2 px-2 text-[11px]">
                                        <TraceCell trace={t.trace} />
                                      </td>
                                    )}
                                    <td className="py-2 pl-2 text-right">
                                      <button
                                        type="button"
                                        onClick={() => openTaskRequirementsModal(t)}
                                        className="px-2.5 py-1 rounded-md border border-[#e2e8f0] bg-[#f8fafc] dark:bg-[#1e293b] text-[11px] font-semibold text-[#3f76ff] dark:text-[#3f76ff] hover:bg-[#f1f5f9] cursor-pointer transition-colors"
                                      >
                                        {reqCount > 0 ? `${reqCount} yêu cầu` : 'Chi tiết'}
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* =================================================================== */
                /* SEPARATED VIEW 2: PERSONAL REPORT (Báo cáo Đóng góp Cá nhân)        */
                /* =================================================================== */
                <div className="space-y-4">
                  {/* Top 5 Personal KPI Cards: Giao, Hoàn thành, Tỷ lệ hoàn thành, Tỷ lệ đúng hạn, TB việc đã duyệt */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3">
                      <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block">
                        Việc được giao
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#0f172a] dark:text-[#f8fafc] block">
                        {selectedOverview?.total ?? 0}
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3">
                      <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block">
                        Đã hoàn thành
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#10b981] block">
                        {selectedOverview?.done ?? 0}
                      </span>
                      <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mt-0.5">
                        Owner đã duyệt Done
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3">
                      <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block">
                        Tỷ lệ hoàn thành
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#3f76ff] block">
                        {selectedOverview?.completionRate ?? 0}%
                      </span>
                      <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mt-0.5">
                        Đã duyệt / Được giao
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] p-3">
                      <span className="text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] block">
                        Tỷ lệ đúng hạn
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#10b981] dark:text-[#10b981] block">
                        {personalInsights?.punctuality?.onTimeRate !== null &&
                        personalInsights?.punctuality?.onTimeRate !== undefined
                          ? `${personalInsights.punctuality.onTimeRate}%`
                          : 'Chưa có'}
                      </span>
                      <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] block mt-0.5">
                        Đúng hạn / Đã duyệt
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3 col-span-2 sm:col-span-1">
                      <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block">
                        TB việc đã duyệt
                      </span>
                      <span className="mt-1 text-xl font-bold text-[#0f172a] dark:text-[#f8fafc] block">
                        {selectedOverview?.approvedTaskAverage !== null &&
                        selectedOverview?.approvedTaskAverage !== undefined
                          ? `${selectedOverview.approvedTaskAverage} / 10`
                          : 'Chưa đủ'}
                      </span>
                    </div>
                  </div>

                  {/* NEW: Personal Open Tasks Progress & Review Contribution Panel */}
                  {personalInsights && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                          Tiến độ các task còn mở & đóng góp chờ duyệt (Review)
                        </h3>
                        <span className="text-[11px] font-semibold text-[#3f76ff] dark:text-[#3f76ff]">
                          Tổng việc còn mở:{' '}
                          {personalInsights.openTasksCount ??
                            personalInsights.awaitingReviewCount +
                              personalInsights.inProgressOnlyCount +
                              personalInsights.notStartedCount}
                        </span>
                      </div>

                      {selectedProgressSegments && (selectedOverview?.total ?? 0) > 0 && (
                        <SegmentedProgress data={selectedProgressSegments} size="sm" />
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] p-2.5">
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] block">
                            Đã nộp · Chờ duyệt (Review)
                          </span>
                          <span className="text-base font-bold text-[#0f172a] dark:text-[#94a3b8]">
                            {personalInsights.awaitingReviewCount}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:bg-[#131b2e] p-2.5">
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] block">
                            Đang thực hiện (In Progress)
                          </span>
                          <span className="text-base font-bold text-[#3f76ff] dark:text-[#3f76ff]">
                            {personalInsights.inProgressOnlyCount}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] p-2.5">
                          <span className="text-[11px] text-[#475569] dark:text-[#94a3b8] block">
                            Chưa bắt đầu (Backlog/To Do)
                          </span>
                          <span className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                            {personalInsights.notStartedCount}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] p-2.5">
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] block">
                            Quá hạn chưa nộp
                          </span>
                          <span className="text-base font-bold text-[#ef4444] dark:text-[#ef4444]">
                            {personalInsights.overdueUnsubmittedCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Personal Punctuality 5-Band Breakdown + Cycle Time */}
                  {personalInsights && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                          Phân bố kỷ luật hạn chót theo thang điểm công việc (0–10)
                        </h3>
                        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          Xét theo mốc nộp được duyệt, không phạt thời gian chờ duyệt
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                        {[
                          {
                            label: 'Đúng hạn (10đ)',
                            count: personalInsights.punctuality.onTimeCount,
                            cls: 'border-[#e2e8f0] bg-white text-[#64748b] dark:bg-[#131b2e] dark:text-[#10b981]',
                          },
                          {
                            label: 'Trễ ≤ 24h (9đ)',
                            count: personalInsights.punctuality.lateUpTo24hCount,
                            cls: 'border-[#e2e8f0] bg-white text-[#64748b] dark:bg-[#131b2e] dark:text-[#F59E0B]',
                          },
                          {
                            label: 'Trễ 24–48h (8đ)',
                            count: personalInsights.punctuality.late24To48hCount,
                            cls: 'border-[#e2e8f0] bg-white text-[#64748b] dark:bg-[#131b2e] dark:text-[#F59E0B]',
                          },
                          {
                            label: 'Trễ 48–72h (7đ)',
                            count: personalInsights.punctuality.late48To72hCount,
                            cls: 'border-[#e2e8f0] bg-white text-[#64748b] dark:bg-[#131b2e] dark:text-[#ef4444]',
                          },
                          {
                            label: 'Trễ > 72h (6đ)',
                            count: personalInsights.punctuality.lateOver72hCount,
                            cls: 'border-[#e2e8f0] bg-white text-[#64748b] dark:bg-[#131b2e] dark:text-[#94a3b8]',
                          },
                        ].map((b) => (
                          <div key={b.label} className={`rounded-lg border p-2.5 ${b.cls}`}>
                            <span className="text-[10px] font-semibold block">{b.label}</span>
                            <span className="mt-0.5 text-base font-bold block">{b.count}</span>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-[11px] text-[#475569] dark:text-[#cbd5e1]">
                        <div className="rounded-md bg-white dark:bg-[#131b2e] border border-[#e2e8f0] dark:border-[#1e293b] px-3 py-2 flex items-center justify-between">
                          <span>TB thời gian xử lý cá nhân (tạo → nộp):</span>
                          <strong className="text-[#0f172a] dark:text-[#f8fafc]">
                            {formatHours(personalInsights.averageProcessingHours)}
                          </strong>
                        </div>
                        <div className="rounded-md bg-white dark:bg-[#131b2e] border border-[#e2e8f0] dark:border-[#1e293b] px-3 py-2 flex items-center justify-between">
                          <span>TB thời gian chờ Owner duyệt (nộp → duyệt):</span>
                          <strong className="text-[#0f172a] dark:text-[#f8fafc]">
                            {formatHours(personalInsights.averageReviewWaitHours)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Per-Task Personal Assessment & Traceability Table */}
                  {personalInsights?.taskAssessments?.length > 0 && (
                    <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                          Truy vết & điểm số từng công việc của {formatSubjectName(selected.subjectUserId)}
                        </h3>
                        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          Nhấn nút yêu cầu để xem điều kiện & ghi chú từng task
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#e2e8f0] dark:border-[#1e293b] text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                              <th className="py-2 pr-2 font-semibold">Công việc</th>
                              <th className="py-2 px-2 font-semibold">Ưu tiên</th>
                              <th className="py-2 px-2 font-semibold">Trạng thái</th>
                              <th className="py-2 px-2 font-semibold">Hạn áp dụng</th>
                              <th className="py-2 px-2 font-semibold text-right">Độ trễ</th>
                              <th className="py-2 px-2 font-semibold text-right">Điểm (/10)</th>
                              {hasTrace && <th className="py-2 px-2 font-semibold">Bấm giờ · Minh chứng</th>}
                              <th className="py-2 pl-2 font-semibold text-right">Yêu cầu thêm</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
                            {personalInsights.taskAssessments.map((ev) => {
                              const stMeta = TASK_STATUS_META[ev.status] || {
                                label: ev.status,
                                className: "border border-[#e2e8f0] bg-white text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] whitespace-nowrap before:mr-1 before:inline-block before:size-1.5 before:rounded-full before:align-middle before:bg-[#94a3b8]",
                              };
                              const prioMeta =
                                TASK_PRIORITY_META[ev.priority || 'NONE'] ||
                                TASK_PRIORITY_META.NONE;
                              const reqCount = Array.isArray(ev.requirements)
                                ? ev.requirements.length
                                : 0;
                              return (
                                <tr key={ev.taskId} className="text-[#0f172a] dark:text-[#f8fafc]">
                                  <td className="py-2.5 pr-2">
                                    <div className="font-mono font-semibold text-[11px]">
                                      {ev.taskId}
                                    </div>
                                    {ev.title && (
                                      <div className="text-[11px] text-[#475569] dark:text-[#cbd5e1]">
                                        {ev.title}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-2">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${prioMeta.className}`}
                                    >
                                      {prioMeta.label}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-2">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${stMeta.className}`}
                                    >
                                      {stMeta.label}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-2 text-[11px] text-[#475569] dark:text-[#cbd5e1]">
                                    {formatVietnameseDateTime(ev.effectiveDueAt) || '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-right text-[11px]">
                                    {ev.lateHours === null
                                      ? '—'
                                      : ev.lateHours === 0
                                        ? '0h'
                                        : `+${ev.lateHours}h`}
                                  </td>
                                  <td className="py-2.5 px-2 text-right font-bold">
                                    {ev.taskScore !== null ? (
                                      <span className="text-[#3f76ff]">{ev.taskScore} / 10</span>
                                    ) : (
                                      <span className="text-[11px] font-normal text-[#64748b]">
                                        Chưa chấm
                                      </span>
                                    )}
                                  </td>
                                  {hasTrace && (
                                    <td className="py-2.5 px-2 text-[11px]">
                                      <TraceCell trace={rawTaskById.get(ev.taskId)?.trace} />
                                    </td>
                                  )}
                                  <td className="py-2.5 pl-2 text-right">
                                    <button
                                      type="button"
                                      onClick={() => openTaskRequirementsModal(ev)}
                                      className="px-2.5 py-1 rounded-md border border-[#e2e8f0] bg-[#f8fafc] dark:bg-[#1e293b] text-[11px] font-semibold text-[#3f76ff] dark:text-[#3f76ff] hover:bg-[#f1f5f9] cursor-pointer transition-colors"
                                    >
                                      {reqCount > 0 ? `${reqCount} yêu cầu` : 'Chi tiết'}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    Ghi chú: Điểm trung bình công việc đã duyệt chưa phải điểm tổng kết cuối đợt (công việc chưa duyệt không tính 0 điểm). Phần công thức điểm tổng kết cuối đợt và trợ lý AI sẽ tích hợp ở bước tiếp theo sau khi chốt quy tắc.
                  </p>
                </div>
              )}

              {/* Version History Timeline */}
              {versions.length > 0 && (
                <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-3.5 space-y-2.5 print:hidden">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] uppercase tracking-wider">
                      Lịch sử phiên bản ({versions.length})
                    </h3>
                    {typeof latestSeriesVersion === 'number' && latestSeriesVersion > 0 && (
                      <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                        Mốc phiên bản cao nhất đã cấp: v{latestSeriesVersion}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    Mỗi phiên bản là một bản ghi độc lập giữ nguyên bản nguồn; bản nháp đang làm nguồn cho phiên bản kế tiếp sẽ được giữ lại và không thể xóa.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {versions.map((ver) => {
                      const isCurrent = ver._id === selected._id;
                      const statusMeta = REPORT_STATUS_META[ver.status];
                      return (
                        <button
                          key={ver._id}
                          type="button"
                          disabled={busy || isCurrent}
                          onClick={() => run(() => loadDetailAndVersions(ver._id))}
                          className={`px-3 py-1.5 rounded-lg border text-left text-xs transition-colors ${
                            isCurrent
                              ? 'border-[#3f76ff] bg-[#f8fafc] font-semibold text-[#0f172a] dark:border-[#3f76ff] dark:bg-[#1e293b] dark:text-[#f8fafc]'
                              : 'border-[#e2e8f0] bg-white hover:border-[#e2e8f0] text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#cbd5e1] cursor-pointer'
                          }`}
                        >
                          <span>Phiên bản v{ver.version}</span>
                          <span className="mx-1.5 text-[#94a3b8]">·</span>
                          <span>{statusMeta ? statusMeta.label : ver.status}</span>
                          <span className="mx-1.5 text-[#94a3b8]">·</span>
                          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                            Lưu #{ver.revision}
                          </span>
                          {isCurrent ? (
                            <span className="ml-1.5 text-[11px] text-[#3f76ff] dark:text-[#3f76ff]">
                              (Đang xem)
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Chia sẻ báo cáo cá nhân cho thành viên khác (quyền report.share) */}
              {selected.type === 'PERSONAL' && canShare && Array.isArray(selected.viewerGrants) && (
                <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-4 space-y-2.5 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                      Chia sẻ báo cáo ({selected.viewerGrants.length})
                    </h3>
                    <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                      Người được chia sẻ chỉ xem được khi báo cáo đã công bố
                    </span>
                  </div>
                  {selected.viewerGrants.length ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {selected.viewerGrants.map((id) => (
                        <li
                          key={id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-2.5 py-0.5 text-[11px] text-[#334155] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#cbd5e1]"
                        >
                          {formatSubjectName(id)}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => saveViewerGrants(selected.viewerGrants.filter((v) => v !== id))}
                            aria-label={`Thu hồi quyền xem của ${formatSubjectName(id)}`}
                            className="text-[#94a3b8] hover:text-[#ef4444] cursor-pointer disabled:opacity-50"
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-[#94a3b8]">Chưa chia sẻ cho ai. Chỉ {formatSubjectName(selected.subjectUserId)} và người quản lý báo cáo xem được.</p>
                  )}
                  <form
                    className="flex flex-wrap items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const id = shareDraft.trim();
                      if (!id || selected.viewerGrants.includes(id)) return;
                      saveViewerGrants([...selected.viewerGrants, id]);
                    }}
                  >
                    <input
                      id="report-share-member"
                      value={shareDraft}
                      onChange={(e) => setShareDraft(e.target.value)}
                      list="report-member-options"
                      maxLength={120}
                      placeholder="Mã thành viên được xem"
                      className="h-8 min-w-0 flex-1 px-3 rounded-lg border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                    />
                    <button
                      type="submit"
                      disabled={busy || !shareDraft.trim()}
                      className="h-8 px-3 rounded-lg border border-[#3f76ff] bg-white dark:bg-[#131b2e] text-xs font-semibold text-[#3f76ff] hover:bg-[#f8fafc] dark:hover:bg-[#1e293b] cursor-pointer transition-colors disabled:opacity-50"
                    >
                      Chia sẻ
                    </button>
                  </form>
                </div>
              )}

              {/* Mục 67: thành viên xem nhận xét Owner dành riêng cho mình trong báo cáo đã công bố */}
              {selected.myMemberComment && (
                <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] p-4 space-y-1.5">
                  <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">Nhận xét Owner dành cho bạn</h3>
                  <p className="text-xs leading-relaxed text-[#334155] dark:text-[#cbd5e1] whitespace-pre-line">
                    {selected.myMemberComment.content}
                  </p>
                  <p className="text-[10px] text-[#94a3b8]">
                    Cập nhật {formatVietnameseDateTime(selected.myMemberComment.updatedAt)}
                  </p>
                </div>
              )}

              {/* Owner Comment Section */}
              {selected.ownerComment !== undefined && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="report-owner-comment"
                      className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]"
                    >
                      Nhận xét báo cáo
                    </label>
                    {selected.status !== 'DRAFT' && (
                      <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                        Báo cáo đã khóa chỉnh sửa — tạo phiên bản mới nếu cần bổ sung
                      </span>
                    )}
                  </div>
                  <textarea
                    id="report-owner-comment"
                    disabled={busy || selected.status !== 'DRAFT' || !canUpdate}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      selected.type === 'PROJECT'
                        ? 'Nhập nhận xét điều phối chung, rủi ro tiến độ dự án hoặc hướng xử lý...'
                        : 'Nhập nhận xét đánh giá chất lượng, kỷ luật hạn chót của thành viên...'
                    }
                    maxLength={10000}
                    rows={3}
                    className="w-full p-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff] disabled:opacity-60"
                  />
                </div>
              )}

              {/* Refresh Draft Confirmation Dialog */}
              {confirmRefresh && selected.status === 'DRAFT' && (
                <div
                  role="alertdialog"
                  aria-label="Xác nhận làm mới số liệu bản nháp"
                  className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] p-4 text-xs text-[#334155] dark:text-[#cbd5e1] space-y-2.5 print:hidden"
                >
                  <p className="font-bold">Xác nhận cập nhật lại số liệu bản nháp?</p>
                  <p className="text-[11px] leading-relaxed">
                    Hệ thống sẽ chụp lại dữ liệu công việc hiện tại theo đúng phạm vi đã chọn, tăng lần lưu nháp từ{' '}
                    <strong>#{selected.revision}</strong> lên{' '}
                    <strong>#{selected.revision + 1}</strong> và đặt lại trạng thái gợi ý AI về chờ tổng hợp mới.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={refreshDraftSnapshot}
                      className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
                    >
                      Xác nhận làm mới
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmRefresh(false)}
                      className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] text-xs font-medium text-[#334155] dark:text-[#cbd5e1] cursor-pointer disabled:opacity-50"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}

              {/* Mục 65 / 67: Chốt và công bố báo cáo */}
              {((selected.status === 'DRAFT' && canFinalize) || (selected.status === 'FINALIZED' && canPublish)) && (
                <div className="pt-3 border-t border-[#f1f5f9] dark:border-[#1e293b] space-y-2.5 print:hidden">
                  {confirmWorkflow ? (
                    <div
                      role="alertdialog"
                      aria-label={confirmWorkflow === 'FINALIZE' ? 'Xác nhận chốt báo cáo' : 'Xác nhận công bố báo cáo'}
                      className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] p-4 text-xs text-[#334155] dark:text-[#cbd5e1] space-y-2.5"
                    >
                      <p className="font-bold">
                        {confirmWorkflow === 'FINALIZE' ? 'Chốt báo cáo này?' : 'Công bố báo cáo này?'}
                      </p>
                      <p className="text-[11px] leading-relaxed">
                        {confirmWorkflow === 'FINALIZE'
                          ? 'Sau khi chốt, số liệu, nhận xét chung và nhận xét từng thành viên bị khóa. Muốn sửa phải tạo phiên bản mới.'
                          : selected.type === 'PROJECT'
                            ? 'Thành viên trong dự án sẽ xem được phần tổng quan; mỗi người chỉ thấy nhận xét dành cho chính mình.'
                            : `${formatSubjectName(selected.subjectUserId)} sẽ xem được báo cáo cá nhân này.`}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => transitionReport(confirmWorkflow)}
                          className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
                        >
                          {confirmWorkflow === 'FINALIZE' ? 'Xác nhận chốt' : 'Xác nhận công bố'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmWorkflow(null)}
                          className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#131b2e] text-xs font-medium text-[#334155] dark:text-[#cbd5e1] cursor-pointer disabled:opacity-50"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                        {selected.status === 'DRAFT'
                          ? 'Bước tiếp theo: chốt báo cáo để khóa nội dung trước khi công bố.'
                          : 'Báo cáo đã chốt — công bố để thành viên xem theo quyền.'}
                      </p>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmWorkflow(selected.status === 'DRAFT' ? 'FINALIZE' : 'PUBLISH')}
                        className="h-8 px-3.5 rounded-lg border border-[#3f76ff] bg-white dark:bg-[#131b2e] text-xs font-semibold text-[#3f76ff] hover:bg-[#f8fafc] dark:hover:bg-[#1e293b] cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {selected.status === 'DRAFT' ? 'Chốt báo cáo' : 'Công bố báo cáo'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Draft Actions Footer */}
              {selected.status === 'DRAFT' && (canUpdate || canDelete) && (
                <div className="pt-3 border-t border-[#f1f5f9] dark:border-[#1e293b] space-y-2.5 print:hidden">
                  {versions.some((ver) => ver.previousReportId === selected._id) && (
                    <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                      Lưu ý: Bản nháp này đang là nguồn của phiên bản kế tiếp nên được bảo toàn lịch sử (không thể xóa khi còn phiên bản tham chiếu).
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {canUpdate && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={saveComment}
                          className="h-8 px-3.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
                        >
                          Lưu nhận xét
                        </button>
                      )}

                      {canUpdate && !confirmRefresh && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmRefresh(true)}
                          className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] text-xs font-semibold text-[#334155] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors disabled:opacity-50"
                        >
                          ↻ Làm mới số liệu nháp
                        </button>
                      )}
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={removeDraft}
                        className="h-8 px-3 rounded-lg border border-[#e2e8f0] bg-white dark:bg-[#0c111d] text-xs font-semibold text-[#ef4444] hover:bg-[#f1f5f9]/60 dark:hover:bg-[#450a0a]/40 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        Xóa bản nháp
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#e2e8f0] bg-white p-8 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col items-center justify-center text-center min-h-[280px] space-y-2">
              <span className="w-10 h-10 rounded-xl bg-[#f8fafc] text-[#94a3b8] dark:bg-[#1e293b] flex items-center justify-center"><svg viewBox="0 0 16 16" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 2.75h5.25L12 5.5v7.75H4z" /><path d="M9 2.75V5.5h3M6 8.5h4M6 10.75h2.5" /></svg></span>
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Chưa chọn báo cáo nào
              </h3>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] max-w-md">
                Chọn một báo cáo ở danh sách bên trái để xem số liệu chuyên sâu theo từng loại báo cáo, chuyển đổi phiên bản hoặc xuất Excel / CSV / PDF.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Centered Task Detail & Additional Requirements Modal (PTIT S-Link style dialog) */}
      {activeTaskModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết công việc và yêu cầu bổ sung"
          onClick={() => setActiveTaskModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-xl border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] shadow-2xl overflow-hidden"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#f1f5f9] dark:border-[#1e293b]">
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Chi tiết công việc & Yêu cầu bổ sung
              </h3>
              <button
                type="button"
                aria-label="Đóng cửa sổ chi tiết"
                onClick={() => setActiveTaskModal(null)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a] dark:hover:bg-[#1e293b] dark:hover:text-[#f8fafc] cursor-pointer transition-colors text-base font-semibold"
              >
                ×
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 text-xs">
              <div className="space-y-1.5 pb-3 border-b border-[#f1f5f9] dark:border-[#1e293b]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#f8fafc] text-[#3f76ff] dark:bg-[#1e293b] dark:text-[#3f76ff]">
                    {activeTaskModal.taskId}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      (TASK_PRIORITY_META[activeTaskModal.priority] || TASK_PRIORITY_META.NONE)
                        .className
                    }`}
                  >
                    Ưu tiên:{' '}
                    {
                      (TASK_PRIORITY_META[activeTaskModal.priority] || TASK_PRIORITY_META.NONE)
                        .label
                    }
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      (TASK_STATUS_META[activeTaskModal.status] || TASK_STATUS_META.TODO).className
                    }`}
                  >
                    {(TASK_STATUS_META[activeTaskModal.status] || TASK_STATUS_META.TODO).label}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] pt-0.5">
                  {activeTaskModal.title || `Công việc ${activeTaskModal.taskId}`}
                </h4>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748b] dark:text-[#94a3b8] pt-1">
                  <span>Phụ trách: {formatSubjectName(activeTaskModal.assigneeId)}</span>
                  <span>
                    Hạn áp dụng: {formatVietnameseDateTime(activeTaskModal.dueAt) || '—'}
                  </span>
                  {activeTaskModal.overdueHours !== null ? (
                    <span className="font-semibold text-[#ef4444] dark:text-[#ef4444]">
                      ⏰ Quá hạn {formatOverdue(activeTaskModal.overdueHours)}
                    </span>
                  ) : null}
                  {activeTaskModal.taskScore !== null ? (
                    <span className="font-semibold text-[#3f76ff]">
                      ⭐ Điểm việc: {activeTaskModal.taskScore} / 10
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Linked Requirements List */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  Yêu cầu đính kèm trên công việc ({activeTaskModal.requirements.length})
                </div>
                {activeTaskModal.requirements.length > 0 ? (
                  <ul className="space-y-1.5">
                    {activeTaskModal.requirements.map((req, idx) => (
                      <li
                        key={`${activeTaskModal.taskId}-req-${idx}`}
                        className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#f8fafc] dark:bg-[#0c111d] px-3 py-2 text-[#0f172a] dark:text-[#f8fafc] flex items-start gap-2"
                      >
                        <span className="text-[#3f76ff] font-bold shrink-0">•</span>
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-lg border border-dashed border-[#cbd5e1] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#0c111d] px-3 py-2.5 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    Chưa có yêu cầu bổ sung trong bản chụp này (nếu đây là bản nháp cũ tạo trước khi cập nhật cấu trúc, bấm &ldquo;↻ Làm mới số liệu nháp&rdquo; để nạp đầy đủ yêu cầu và ghi chú mới nhất của công việc).
                  </p>
                )}
              </div>

              {/* Additional Task Note */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  Ghi chú bổ sung trên công việc
                </div>
                <div className="rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] px-3 py-2.5 text-[#334155] dark:text-[#cbd5e1] leading-relaxed">
                  {activeTaskModal.note || 'Không có ghi chú riêng đính kèm trên công việc này.'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
