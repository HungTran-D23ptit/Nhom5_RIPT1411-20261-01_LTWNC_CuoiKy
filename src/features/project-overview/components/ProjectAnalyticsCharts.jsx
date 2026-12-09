import { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router';
import Chart from 'react-apexcharts';
import { ThemeContext } from 'app/contexts/theme/context';
import { PlanePriorityIcon } from 'app/pages/projects/components/PlanePriorityIcon';
import { StatusDistributionChart } from 'src/features/work-progress/ProgressCharts';
import { canViewProjectProgress, projectProgressPath } from 'src/features/work-progress/progress';
import { assigneeIds } from 'src/features/work-task/taskFields';

const STATUS_COLOR_MAP = {
  TODO: '#f59e0b',
  IN_PROGRESS: '#3f76ff',
  REVIEW: '#8b5cf6',
  DONE: '#10b981',
};

const COLUMN_COLOR_MAP = {
  'col-backlog': '#64748b',
  'col-todo': '#f59e0b',
  'col-progress': '#3f76ff',
  'col-review': '#8b5cf6',
  'col-done': '#10b981',
};

const resolveColumnColor = (col) =>
  STATUS_COLOR_MAP[col.statusGroup] || COLUMN_COLOR_MAP[col.id] || '#3f76ff';

const isDoneIssue = (i) =>
  i.status === 'DONE' || String(i.columnId || '').toLowerCase().includes('done');

const isReviewIssue = (i) =>
  i.status === 'REVIEW' || String(i.columnId || '').toLowerCase().includes('review');

const isInProgressIssue = (i) =>
  i.status === 'IN_PROGRESS' ||
  isReviewIssue(i) ||
  String(i.columnId || '').toLowerCase().includes('progress');

const isOverdueIssue = (i) =>
  Boolean(
    i.dueDate &&
      new Date(
        i.dueDate.length === 10 ? `${i.dueDate}T23:59:59.999+07:00` : i.dueDate,
      ).getTime() < Date.now() &&
      !isDoneIssue(i) &&
      !isReviewIssue(i),
  );

const panel = 'rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900';

export function ProjectAnalyticsCharts({
  projectId,
  dashboard = null,
  columns = [],
  issues = [],
  members = [],
  role,
}) {
  const theme = useContext(ThemeContext);
  const isDark = Boolean(theme?.isDark);
  const [activeTab, setActiveTab] = useState('distribution');

  const total = issues.length;
  const doneCount = issues.filter(isDoneIssue).length;
  const completionRate = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const statusCounts = useMemo(() => {
    if (dashboard && dashboard.tasksByStatus) {
      return {
        totalTasks: dashboard.totalTasks ?? 0,
        todo: dashboard.tasksByStatus.todo ?? 0,
        inProgress: dashboard.tasksByStatus.inProgress ?? 0,
        review: dashboard.tasksByStatus.review ?? 0,
        done: dashboard.tasksByStatus.done ?? 0,
        completionRate: dashboard.completionRate ?? 0,
      };
    }
    let todo = 0;
    let inProgress = 0;
    let review = 0;
    let done = 0;
    for (const issue of issues) {
      if (isDoneIssue(issue)) done += 1;
      else if (isReviewIssue(issue)) review += 1;
      else if (isInProgressIssue(issue)) inProgress += 1;
      else todo += 1;
    }
    const count = issues.length;
    return {
      totalTasks: count,
      todo,
      inProgress,
      review,
      done,
      completionRate: count > 0 ? (done / count) * 100 : 0,
    };
  }, [dashboard, issues]);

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
      if (isDoneIssue(issue)) bucket.done += 1;
      else if (isOverdueIssue(issue)) bucket.overdue += 1;
      else if (isInProgressIssue(issue)) bucket.inProgress += 1;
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

  if (columns.length === 0 && issues.length === 0 && statusCounts.totalTasks === 0) return null;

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
      animations: { enabled: true, easing: 'easeinout', speed: 400 },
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
    dataLabels: { enabled: false },
    legend: { show: false },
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
        style: { fontSize: '11px', colors: isDark ? '#64748b' : '#94a3b8' },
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
      y: { formatter: (val) => `${val} công việc` },
    },
  };

  const columnChartSeries = [{ name: 'Số lượng thẻ', data: columnChartData }];

  const maxMemberTasks = Math.max(...memberWorkload.map((m) => m.total), 2);
  const memberWorkloadOptions = {
    chart: {
      type: 'bar',
      stacked: true,
      toolbar: { show: false },
      fontFamily: 'inherit',
      background: 'transparent',
      animations: { enabled: true, easing: 'easeinout', speed: 400 },
    },
    colors: ['#10b981', '#3f76ff', '#94a3b8', '#ef4444'],
    plotOptions: {
      bar: { horizontal: true, borderRadius: 4, barHeight: '56%' },
    },
    dataLabels: { enabled: false },
    xaxis: {
      categories: memberWorkload.map((m) => m.name),
      max: maxMemberTasks,
      tickAmount: Math.min(maxMemberTasks, 5),
      forceNiceScale: true,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        formatter: (val) => Math.floor(val),
        style: { fontSize: '11px', colors: isDark ? '#64748b' : '#94a3b8' },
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
      labels: { colors: isDark ? '#cbd5e1' : '#475569' },
      markers: { size: 6, shape: 'square', offsetX: -2 },
    },
    tooltip: {
      theme: isDark ? 'dark' : 'light',
      y: { formatter: (val) => `${val} công việc` },
    },
  };

  const memberWorkloadSeries = [
    { name: 'Hoàn thành', data: memberWorkload.map((m) => m.done) },
    { name: 'Đang làm', data: memberWorkload.map((m) => m.inProgress) },
    { name: 'Cần làm', data: memberWorkload.map((m) => m.todo) },
    { name: 'Quá hạn', data: memberWorkload.map((m) => m.overdue) },
  ];

  const memberChartHeight = Math.max(240, memberWorkload.length * 46);

  const last7Days = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    d.setDate(d.getDate() - (6 - idx));
    return d;
  });
  const trendDates = last7Days.map((d) => `${d.getDate()} Th${d.getMonth() + 1}`);
  const createdTrendData = last7Days.map(
    (d) =>
      issues.filter((i) => i.createdAt && new Date(i.createdAt).getTime() <= d.getTime())
        .length,
  );
  const resolvedTrendData = last7Days.map(
    (d) =>
      issues.filter(
        (i) =>
          isDoneIssue(i) &&
          i.createdAt &&
          new Date(i.createdAt).getTime() <= d.getTime(),
      ).length,
  );

  const createdVsResolvedOptions = {
    chart: {
      type: 'area',
      toolbar: { show: false },
      fontFamily: 'inherit',
      background: 'transparent',
    },
    colors: ['#10b981', '#3f76ff'],
    stroke: { curve: 'smooth', width: 2.5 },
    fill: {
      type: 'gradient',
      gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0.05, stops: [0, 95, 100] },
    },
    dataLabels: { enabled: false },
    xaxis: {
      categories: trendDates,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { fontSize: '11px', colors: isDark ? '#94a3b8' : '#64748b' } },
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: {
        formatter: (val) => Math.floor(val),
        style: { fontSize: '11px', colors: isDark ? '#64748b' : '#94a3b8' },
      },
    },
    grid: { borderColor: isDark ? '#1e293b' : '#f1f5f9', strokeDashArray: 4 },
    tooltip: { theme: isDark ? 'dark' : 'light' },
    legend: {
      position: 'top',
      horizontalAlign: 'right',
      fontSize: '11px',
      labels: { colors: isDark ? '#cbd5e1' : '#475569' },
      markers: { radius: 12 },
    },
  };

  const createdVsResolvedSeries = [
    { name: 'Đã hoàn thành', data: resolvedTrendData },
    { name: 'Tạo mới', data: createdTrendData },
  ];

  const priorityMeta = [
    { key: 'urgent', label: 'Khẩn cấp', color: '#ef4444', count: issues.filter((i) => i.priority === 'urgent').length },
    { key: 'high', label: 'Ưu tiên cao', color: '#f97316', count: issues.filter((i) => i.priority === 'high').length },
    { key: 'medium', label: 'Ưu tiên vừa', color: '#f59e0b', count: issues.filter((i) => i.priority === 'medium').length },
    { key: 'low', label: 'Ưu tiên thấp', color: '#3b82f6', count: issues.filter((i) => i.priority === 'low').length },
  ];

  return (
    <section aria-label="Biểu đồ và phân tích dự án" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Biểu đồ & Phân tích
        </h2>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('distribution')}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              activeTab === 'distribution'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Phân bổ công việc
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trends')}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              activeTab === 'trends'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Xu hướng & Ưu tiên
          </button>
        </div>
      </div>

      {activeTab === 'distribution' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <StatusDistributionChart
                counts={statusCounts}
                title="Cơ cấu trạng thái"
                subtitle="Tỷ trọng công việc theo từng giai đoạn xử lý"
              />
            </div>

            <div className={`${panel} flex flex-col justify-between lg:col-span-7`}>
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Phân bố công việc theo cột Kanban
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Số lượng thẻ theo từng cột trạng thái
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {total} thẻ
                  </span>
                </div>

                <div className="h-64 w-full">
                  {columns.length > 0 ? (
                    <Chart
                      options={columnChartOptions}
                      series={columnChartSeries}
                      type="bar"
                      height="100%"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Chưa có dữ liệu cột Kanban
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                {columns.map((col) => (
                  <div key={col.id} className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: resolveColumnColor(col) }}
                    />
                    <span>{col.title}:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {issues.filter((i) => i.columnId === col.id).length}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={`${panel} flex flex-col justify-between`}>
            <div>
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Khối lượng công việc theo thành viên
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Số lượng thẻ theo thành viên và tình trạng xử lý
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {members.length} thành viên
                  </span>
                  {canViewProjectProgress(role) && projectId && (
                    <Link
                      to={projectProgressPath(projectId)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-400 dark:hover:bg-slate-700"
                    >
                      Tiến độ của tôi
                    </Link>
                  )}
                </div>
              </div>

              <div className="max-h-64 w-full overflow-y-auto">
                {memberWorkload.length > 0 ? (
                  <Chart
                    options={memberWorkloadOptions}
                    series={memberWorkloadSeries}
                    type="bar"
                    height={memberChartHeight}
                  />
                ) : (
                  <div className="flex h-60 items-center justify-center text-xs text-slate-400">
                    Chưa có dữ liệu thành viên trong dự án
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>
                Đang phụ trách công việc:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {memberWorkload.filter((m) => !m.isUnassigned && m.total > 0).length}/{members.length}
                </strong>{' '}
                thành viên
              </span>
              <span>
                Chưa giao:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {memberWorkload.find((m) => m.isUnassigned)?.total ?? 0}
                </strong>{' '}
                thẻ
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={panel}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Xu hướng tạo mới và hoàn thành (7 ngày)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  So sánh thẻ tạo mới và hoàn thành trong 7 ngày gần nhất
                </p>
              </div>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {completionRate}% hoàn thành
              </span>
            </div>
            <div className="h-64 w-full">
              <Chart
                options={createdVsResolvedOptions}
                series={createdVsResolvedSeries}
                type="area"
                height="100%"
              />
            </div>
          </div>

          <div className={panel}>
            <h3 className="mb-3 text-xs font-bold text-slate-900 dark:text-slate-100">
              Phân loại theo mức độ ưu tiên
            </h3>
            <div className="space-y-3">
              {priorityMeta.map((prio) => {
                const pct = total > 0 ? Math.round((prio.count / total) * 100) : 0;
                return (
                  <div key={prio.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                        <PlanePriorityIcon priority={prio.key} />
                        <span>{prio.label}</span>
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                        {prio.count} thẻ ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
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
        </div>
      )}
    </section>
  );
}

