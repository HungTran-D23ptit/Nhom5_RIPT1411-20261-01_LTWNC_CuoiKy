import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import Chart from 'react-apexcharts';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import ProjectPermissionGuard from 'middleware/ProjectPermissionGuard';
import { useThemeContext } from 'app/contexts/theme/context';
import { PlanePriorityIcon } from './components/PlanePriorityIcon';
import { SegmentedProgress } from './components/SegmentedProgress';
import PlaneAvatar from './components/PlaneAvatar';
import { ACTIVE_PROJECT_STORAGE_KEY } from 'src/features/evidence/constants';
import { ActivityFeed } from 'src/features/activity/components/ActivityFeed';
import { canViewProjectProgress, projectProgressPath } from 'src/features/work-progress/progress';
import { assigneeIds } from 'src/features/work-task/taskFields';

export default function AnalyticsPage() {
  const {
    activeProjectId,
    columns,
    issues,
    members,
    role,
    activities,
    hasProjectPermission,
  } = useProject();

  const canReadActivity = hasProjectPermission(PROJECT_PERMISSION.ACTIVITY_READ);
  const memberIds = useMemo(() => new Set(members.map(({ id }) => id)), [members]);

  const { isDark } = useThemeContext();
  const [activeTab, setActiveTab] = useState('overview');
  const activityProjectId =
    activeProjectId || localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY) || '';

  const isDoneIssue = (i) =>
    i.status === 'DONE' || String(i.columnId || '').toLowerCase().includes('done');
  const isReviewIssue = (i) =>
    i.status === 'REVIEW' || String(i.columnId || '').toLowerCase().includes('review');
  const isInProgressIssue = (i) =>
    i.status === 'IN_PROGRESS' ||
    i.status === 'REVIEW' ||
    String(i.columnId || '').toLowerCase().includes('progress') ||
    String(i.columnId || '').toLowerCase().includes('review');

  const total = issues.length;
  const doneCount = issues.filter(isDoneIssue).length;
  const inProgressCount = issues.filter(isInProgressIssue).length;

  const isOverdueIssue = (i) =>
    Boolean(
      i.dueDate &&
        new Date(
          i.dueDate.length === 10 ? `${i.dueDate}T23:59:59.999+07:00` : i.dueDate,
        ).getTime() < Date.now() &&
        !isDoneIssue(i) &&
        !isReviewIssue(i),
    );

  const overdueCount = issues.filter(isOverdueIssue).length;

  const memberWorkload = useMemo(() => {
    const map = new Map();
    for (const member of members) {
      if (!member?.id) continue;
      map.set(member.id, {
        id: member.id,
        name: member.name || member.email || member.id,
        done: 0,
        inProgress: 0,
        todo: 0,
        overdue: 0,
        total: 0,
        isUnassigned: false,
      });
    }

    const ensureBucket = (id, name, isUnassigned = false) => {
      if (!map.has(id)) {
        map.set(id, {
          id,
          name,
          done: 0,
          inProgress: 0,
          todo: 0,
          overdue: 0,
          total: 0,
          isUnassigned,
        });
      }
      return map.get(id);
    };

    const addTaskToBucket = (bucket, issue) => {
      bucket.total += 1;
      const done =
        issue.status === 'DONE' ||
        String(issue.columnId || '').toLowerCase().includes('done');
      const review =
        issue.status === 'REVIEW' ||
        String(issue.columnId || '').toLowerCase().includes('review');
      const inProgress =
        issue.status === 'IN_PROGRESS' ||
        review ||
        String(issue.columnId || '').toLowerCase().includes('progress');
      const overdue = Boolean(
        issue.dueDate &&
          new Date(
            issue.dueDate.length === 10
              ? `${issue.dueDate}T23:59:59.999+07:00`
              : issue.dueDate,
          ).getTime() < Date.now() &&
          !done &&
          !review,
      );

      if (done) bucket.done += 1;
      else if (overdue) bucket.overdue += 1;
      else if (inProgress) bucket.inProgress += 1;
      else bucket.todo += 1;
    };

    for (const issue of issues) {
      const ids = assigneeIds(issue);
      if (ids.length === 0) {
        addTaskToBucket(ensureBucket('__unassigned__', 'Chưa giao', true), issue);
      } else {
        for (const id of ids) {
          addTaskToBucket(ensureBucket(id, id, false), issue);
        }
      }
    }

    return [...map.values()].sort((a, b) => {
      if (a.isUnassigned !== b.isUnassigned) return a.isUnassigned ? 1 : -1;
      if (b.total !== a.total) return b.total - a.total;
      return a.name.localeCompare(b.name, 'vi');
    });
  }, [issues, members]);

  const maxMemberTasks = Math.max(...memberWorkload.map((m) => m.total), 2);

  const memberWorkloadOptions = {
    chart: {
      type: 'bar',
      stacked: true,
      toolbar: { show: false },
      fontFamily: 'inherit',
      background: 'transparent',
      animations: {
        enabled: true,
        easing: 'easeinout',
        speed: 400,
      },
    },
    colors: ['#10b981', '#3f76ff', '#94a3b8', '#ef4444'],
    plotOptions: {
      bar: {
        horizontal: true,
        borderRadius: 4,
        barHeight: '56%',
      },
    },
    dataLabels: {
      enabled: false,
    },
    xaxis: {
      categories: memberWorkload.map((m) => m.name),
      max: maxMemberTasks,
      tickAmount: Math.min(maxMemberTasks, 5),
      forceNiceScale: true,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        formatter: (val) => Math.floor(val),
        style: {
          fontSize: '11px',
          colors: isDark ? '#64748b' : '#94a3b8',
        },
      },
    },
    yaxis: {
      labels: {
        maxWidth: 140,
        style: {
          fontSize: '11px',
          fontWeight: 500,
          colors: isDark ? '#cbd5e1' : '#334155',
        },
      },
    },
    grid: {
      borderColor: isDark ? '#1e293b' : '#f1f5f9',
      strokeDashArray: 4,
      xaxis: { lines: { show: true } },
      yaxis: { lines: { show: false } },
      padding: { top: 0, right: 12, bottom: 0, left: 4 },
    },
    legend: {
      position: 'top',
      horizontalAlign: 'right',
      fontSize: '11px',
      labels: {
        colors: isDark ? '#cbd5e1' : '#475569',
      },
      markers: {
        size: 6,
        shape: 'square',
        offsetX: -2,
      },
    },
    tooltip: {
      theme: isDark ? 'dark' : 'light',
      y: {
        formatter: (val) => `${val} công việc`,
      },
    },
  };

  const memberWorkloadSeries = [
    { name: 'Hoàn thành', data: memberWorkload.map((m) => m.done) },
    { name: 'Đang làm', data: memberWorkload.map((m) => m.inProgress) },
    { name: 'Chưa làm', data: memberWorkload.map((m) => m.todo) },
    { name: 'Quá hạn', data: memberWorkload.map((m) => m.overdue) },
  ];

  const memberChartHeight = Math.max(260, memberWorkload.length * 46);

  const completionRate = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const invalidOrUnassignedCount = issues.filter((issue) => !issue.assigneeId || !memberIds.has(issue.assigneeId)).length;

  const statusColorMap = {
    TODO: '#f59e0b',
    IN_PROGRESS: '#3f76ff',
    REVIEW: '#8b5cf6',
    DONE: '#10b981',
  };

  const columnColorMap = {
    'col-backlog': '#64748b',
    'col-todo': '#f59e0b',
    'col-progress': '#3f76ff',
    'col-review': '#8b5cf6',
    'col-done': '#10b981',
  };

  const resolveColumnColor = (col) =>
    statusColorMap[col.statusGroup] || columnColorMap[col.id] || '#3f76ff';

  const columnChartCategories = columns.map((c) => c.title);
  const columnChartColors = columns.map(resolveColumnColor);
  const columnChartData = columns.map(
    (c) => issues.filter((i) => i.columnId === c.id).length,
  );

  const maxColCount = Math.max(...columnChartData, 2);

  const columnChartOptions = {
    chart: {
      type: 'bar',
      toolbar: { show: false },
      fontFamily: 'inherit',
      background: 'transparent',
      animations: {
        enabled: true,
        easing: 'easeinout',
        speed: 400,
      },
    },
    colors: columnChartColors,
    plotOptions: {
      bar: {
        distributed: true,
        borderRadius: 6,
        borderRadiusApplication: 'end',
        columnWidth: '42%',
      },
    },
    dataLabels: {
      enabled: false,
    },
    legend: {
      show: false,
    },
    xaxis: {
      categories: columnChartCategories,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        style: {
          fontSize: '11px',
          fontWeight: 500,
          colors: isDark ? '#94a3b8' : '#64748b',
        },
      },
    },
    yaxis: {
      min: 0,
      max: maxColCount + 1,
      tickAmount: Math.min(maxColCount + 1, 5),
      forceNiceScale: true,
      labels: {
        formatter: (val) => Math.floor(val),
        style: {
          fontSize: '11px',
          colors: isDark ? '#64748b' : '#94a3b8',
        },
      },
    },
    grid: {
      borderColor: isDark ? '#1e293b' : '#f1f5f9',
      strokeDashArray: 4,
      yaxis: { lines: { show: true } },
      xaxis: { lines: { show: false } },
      padding: { top: 0, right: 10, bottom: 0, left: 10 },
    },
    tooltip: {
      theme: isDark ? 'dark' : 'light',
      y: {
        formatter: (val) => `${val} công việc`,
      },
    },
  };

  const columnChartSeries = [
    {
      name: 'Số lượng thẻ',
      data: columnChartData,
    },
  ];

  const last7Days = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    d.setDate(d.getDate() - (6 - idx));
    return d;
  });
  const trendDates = last7Days.map(
    (d) => `${d.getDate()} Th${d.getMonth() + 1}`
  );
  const createdTrendData = last7Days.map(
    (d) =>
      issues.filter(
        (i) => i.createdAt && new Date(i.createdAt).getTime() <= d.getTime()
      ).length
  );
  const resolvedTrendData = last7Days.map(
    (d) =>
      issues.filter(
        (i) =>
          isDoneIssue(i) &&
          i.createdAt &&
          new Date(i.createdAt).getTime() <= d.getTime()
      ).length
  );
  const createdVsResolvedOptions = {
    chart: {
      type: 'area',
      toolbar: { show: false },
      fontFamily: 'inherit',
      background: 'transparent',
    },
    colors: ['#10b981', '#3f76ff'],
    stroke: {
      curve: 'smooth',
      width: 2.5,
    },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.35,
        opacityTo: 0.05,
        stops: [0, 95, 100],
      },
    },
    dataLabels: { enabled: false },
    xaxis: {
      categories: trendDates,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        style: {
          fontSize: '11px',
          colors: isDark ? '#94a3b8' : '#64748b',
        },
      },
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: {
        formatter: (val) => Math.floor(val),
        style: {
          fontSize: '11px',
          colors: isDark ? '#64748b' : '#94a3b8',
        },
      },
    },
    grid: {
      borderColor: isDark ? '#1e293b' : '#f1f5f9',
      strokeDashArray: 4,
    },
    tooltip: {
      theme: isDark ? 'dark' : 'light',
    },
    legend: {
      position: 'top',
      horizontalAlign: 'right',
      fontSize: '12px',
      labels: {
        colors: isDark ? '#cbd5e1' : '#475569',
      },
      markers: {
        radius: 12,
      },
    },
  };

  const createdVsResolvedSeries = [
    {
      name: 'Đã hoàn thành',
      data: resolvedTrendData,
    },
    {
      name: 'Tạo mới',
      data: createdTrendData,
    },
  ];

  const priorityCounts = {
    urgent: issues.filter((i) => i.priority === 'urgent').length,
    high: issues.filter((i) => i.priority === 'high').length,
    medium: issues.filter((i) => i.priority === 'medium').length,
    low: issues.filter((i) => i.priority === 'low').length,
  };

  const priorityMeta = [
    { key: 'urgent', label: 'Khẩn cấp', color: '#ef4444', count: priorityCounts.urgent },
    { key: 'high', label: 'Ưu tiên cao', color: '#f97316', count: priorityCounts.high },
    { key: 'medium', label: 'Ưu tiên vừa', color: '#f59e0b', count: priorityCounts.medium },
    { key: 'low', label: 'Ưu tiên thấp', color: '#3b82f6', count: priorityCounts.low },
  ];

  const progressData = [
    { id: 'done', name: 'Đã hoàn thành', value: doneCount, color: '#16a34a' },
    { id: 'progress', name: 'Đang thực hiện', value: inProgressCount, color: '#3f76ff' },
    { id: 'backlog', name: 'Tồn đọng', value: Math.max(0, total - doneCount - inProgressCount), color: '#64748b' },
  ];

  return (
    <ProjectPermissionGuard permissions={[PROJECT_PERMISSION.ANALYTICS_READ]}>
    <div className="h-full w-full overflow-auto p-4 lg:p-6 space-y-6 bg-[#f8fafc] dark:bg-[#0c111d] select-none">
      {invalidOrUnassignedCount > 0 && (
        <p role="status" className="rounded-xl border border-amber-300/80 bg-amber-50/90 dark:border-amber-500/30 dark:bg-amber-950/30 p-3.5 text-xs text-amber-950 dark:text-amber-200">
          Có {invalidOrUnassignedCount}/{total} công việc chưa gán người hoặc chưa có thông tin thành viên.
          Các công việc này vẫn được tính trong tổng số. Vai trò hiện tại không làm mất đóng góp đã ghi nhận.
        </p>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#3f76ff] text-white flex items-center justify-center text-xs font-bold shrink-0">
              📊
            </span>
            <h1 className="text-lg font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Phân tích dự án
            </h1>
          </div>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
            Thông số tiến độ và hoạt động của dự án
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] self-start">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-white text-[#0f172a] shadow-xs dark:bg-[#0c111d] dark:text-[#f8fafc]'
                : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc]'
            }`}
          >
            Tổng quan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trends')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'trends'
                ? 'bg-white text-[#0f172a] shadow-xs dark:bg-[#0c111d] dark:text-[#f8fafc]'
                : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc]'
            }`}
          >
            Xu hướng
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4.5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#64748b] dark:text-[#94a3b8]">
              <span className="text-xs font-semibold">Tổng số công việc</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#eef2ff] text-[#3f76ff] dark:bg-[#1e293b] dark:text-[#3f76ff]">
                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
                </svg>
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#0f172a] dark:text-[#f8fafc]">
                {total}
              </span>
              <span className="text-xs text-[#94a3b8]">công việc</span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#f1f5f9] dark:border-[#1e293b] flex items-center justify-between text-[11px] text-[#64748b] dark:text-[#94a3b8]">
            <span>Số cột trạng thái:</span>
            <span className="font-semibold text-[#0f172a] dark:text-white">{columns.length} cột</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4.5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#64748b] dark:text-[#94a3b8]">
              <span className="text-xs font-semibold">Đang thực hiện</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#eef2ff] text-[#3f76ff] dark:bg-[#1e293b] dark:text-[#3f76ff]">
                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                </svg>
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#3f76ff]">
                {inProgressCount}
              </span>
              <span className="text-xs text-[#94a3b8]">Đang làm và chờ duyệt</span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#f1f5f9] dark:border-[#1e293b] flex items-center justify-between text-[11px] text-[#64748b] dark:text-[#94a3b8]">
            <span>Tỷ lệ tiến hành:</span>
            <span className="font-semibold text-[#3f76ff]">
              {total > 0 ? Math.round((inProgressCount / total) * 100) : 0}%
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4.5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#64748b] dark:text-[#94a3b8]">
              <span className="text-xs font-semibold">Tỷ lệ hoàn thành</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ecfdf5] text-[#10b981] dark:bg-[#064e3b] dark:text-[#34d399]">
                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#10b981]">
                {completionRate}%
              </span>
              <span className="text-xs text-[#94a3b8]">({doneCount}/{total} thẻ)</span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#f1f5f9] dark:border-[#1e293b]">
            <SegmentedProgress data={progressData} size="sm" />
          </div>
        </div>

        <div className="rounded-xl border border-[#e2e8f0] bg-white p-4.5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#64748b] dark:text-[#94a3b8]">
              <span className="text-xs font-semibold">Thẻ quá hạn</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#fee2e2] text-[#ef4444] dark:bg-[#450a0a] dark:text-[#f87171]">
                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#ef4444]">
                {overdueCount}
              </span>
              <span className="text-xs text-[#94a3b8]">cần xử lý ngay</span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#f1f5f9] dark:border-[#1e293b] flex items-center justify-between text-[11px]">
            <span className="text-[#64748b] dark:text-[#94a3b8]">Trạng thái:</span>
            <span className={overdueCount > 0 ? 'text-[#ef4444] font-semibold' : 'text-[#10b981] font-semibold'}>
              {overdueCount > 0 ? 'Có rủi ro hạn chót' : 'Đúng hạn 100%'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  Phân bố công việc theo cột Kanban
                </h3>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                  Số lượng thẻ tương ứng theo từng cột trạng thái trong quy trình
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#f1f5f9] text-[#475569] dark:bg-[#1e293b] dark:text-[#94a3b8]">
                {total} thẻ
              </span>
            </div>

            <div className="h-72 w-full">
              {columns.length > 0 ? (
                <Chart
                  options={columnChartOptions}
                  series={columnChartSeries}
                  type="bar"
                  height="100%"
                />
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-[#94a3b8]">
                  Chưa có dữ liệu cột Kanban
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#f1f5f9] dark:border-[#1e293b] flex flex-wrap items-center gap-3">
            {columns.map((col) => (
              <div key={col.id} className="flex items-center gap-1.5 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: resolveColumnColor(col) }}
                />
                <span>{col.title}:</span>
                <span className="font-semibold text-[#0f172a] dark:text-white">
                  {issues.filter((i) => i.columnId === col.id).length}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e] flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  Khối lượng công việc theo thành viên
                </h3>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                  Phân bổ số lượng thẻ theo từng thành viên và tình trạng xử lý
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#f1f5f9] text-[#475569] dark:bg-[#1e293b] dark:text-[#94a3b8]">
                  {members.length} thành viên
                </span>
                {canViewProjectProgress(role) && activeProjectId && (
                  <Link
                    to={projectProgressPath(activeProjectId)}
                    className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-[11px] font-semibold text-[#3f76ff] hover:bg-[#eef2ff] dark:border-[#334155] dark:bg-[#0c111d] dark:text-[#60a5fa] dark:hover:bg-[#1e293b]"
                  >
                    Tiến độ của tôi
                  </Link>
                )}
              </div>
            </div>

            <div className="max-h-72 w-full overflow-y-auto">
              {memberWorkload.length > 0 ? (
                <Chart
                  options={memberWorkloadOptions}
                  series={memberWorkloadSeries}
                  type="bar"
                  height={memberChartHeight}
                />
              ) : (
                <div className="h-64 flex items-center justify-center text-xs text-[#94a3b8]">
                  Chưa có dữ liệu thành viên trong dự án
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#f1f5f9] dark:border-[#1e293b] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
            <span>
              Đang phụ trách công việc:{' '}
              <strong className="text-[#0f172a] dark:text-white">
                {memberWorkload.filter((m) => !m.isUnassigned && m.total > 0).length}/{members.length}
              </strong>{' '}
              thành viên
            </span>
            <span>
              Chưa giao:{' '}
              <strong className="text-[#0f172a] dark:text-white">
                {memberWorkload.find((m) => m.isUnassigned)?.total ?? 0}
              </strong>{' '}
              thẻ
            </span>
          </div>
        </div>
      </div>

      {activeTab === 'trends' ? (
        <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Xu hướng tạo mới và giải quyết công việc
              </h3>
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                So sánh số lượng thẻ được tạo mới với số lượng thẻ đã hoàn thành trong 7 ngày qua
              </p>
            </div>
            <span className="text-xs font-semibold text-[#10b981]">
              +{completionRate}% tiến độ
            </span>
          </div>
          <div className="h-72 w-full">
            <Chart
              options={createdVsResolvedOptions}
              series={createdVsResolvedSeries}
              type="area"
              height="100%"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e]">
            <h3 className="mb-3 text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Phân loại theo mức độ ưu tiên
            </h3>
            <div className="space-y-3">
              {priorityMeta.map((prio) => {
                const pct = total > 0 ? Math.round((prio.count / total) * 100) : 0;
                return (
                  <div key={prio.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-[#475569] dark:text-[#cbd5e1] font-medium">
                        <PlanePriorityIcon priority={prio.key} />
                        <span>{prio.label}</span>
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                        {prio.count} thẻ ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#f1f5f9] dark:bg-[#1e293b] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: prio.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {canReadActivity && (
            <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e]">
              <h3 className="mb-3 text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Nhật ký hoạt động dự án gần đây
              </h3>
              <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                {activityProjectId ? (
                  <ActivityFeed projectId={activityProjectId} compact limit={8} />
                ) : activities.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#94a3b8]">
                    Chưa có hoạt động dự án nào
                  </div>
                ) : (
                  activities.map((act) => {
                    const actorDisplay = act.actorName || act.userName || 'Thành viên';
                    return (
                      <div
                        key={act.id}
                        className="flex items-center justify-between border-b border-[#f1f5f9] pb-2.5 text-xs dark:border-[#1e293b] last:border-0"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlaneAvatar
                            name={actorDisplay}
                            avatar={act.userAvatar}
                            size="h-6 w-6"
                            textSize="text-xs"
                          />
                          <div className="truncate">
                            <span className="font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                              {actorDisplay}
                            </span>{' '}
                            <span className="text-[#64748b] dark:text-[#94a3b8]">{act.action}</span>{' '}
                            <span className="font-medium text-[#3f76ff]">{act.target}</span>
                          </div>
                        </div>
                        <span className="text-[10px] text-[#94a3b8] shrink-0 ml-2">
                          {act.time}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
    </ProjectPermissionGuard>
  );
}
