import { useContext, useMemo } from 'react';
import Chart from 'react-apexcharts';
import { ThemeContext } from 'app/contexts/theme/context';
import { PROGRESS_STATUSES, formatCompletionRate, formatPercentShare } from './progress';

const panelClass =
  'rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5';

export function StatusDistributionChart({
  counts,
  title = 'Cơ cấu trạng thái',
  subtitle = 'Tỷ trọng công việc theo từng giai đoạn xử lý',
}) {
  const theme = useContext(ThemeContext);
  const isDark = Boolean(theme?.isDark);
  const total = counts?.totalTasks ?? 0;

  const series = useMemo(
    () => PROGRESS_STATUSES.map(({ key }) => counts?.[key] ?? 0),
    [counts],
  );

  const options = useMemo(
    () => ({
      chart: {
        type: 'donut',
        toolbar: { show: false },
        fontFamily: 'inherit',
        background: 'transparent',
        animations: { enabled: true, easing: 'easeinout', speed: 350 },
      },
      labels: PROGRESS_STATUSES.map((s) => s.label),
      colors: PROGRESS_STATUSES.map((s) => s.color),
      stroke: {
        width: 2,
        colors: [isDark ? '#0f172a' : '#ffffff'],
      },
      legend: { show: false },
      dataLabels: { enabled: false },
      plotOptions: {
        pie: {
          donut: {
            size: '70%',
            labels: {
              show: true,
              name: {
                show: true,
                fontSize: '11px',
                fontWeight: 500,
                color: isDark ? '#94a3b8' : '#64748b',
                offsetY: -4,
              },
              value: {
                show: true,
                fontSize: '20px',
                fontWeight: 700,
                color: isDark ? '#f8fafc' : '#0f172a',
                offsetY: 4,
                formatter: (val) => `${val}`,
              },
              total: {
                show: true,
                showAlways: true,
                label: 'Hoàn thành',
                fontSize: '11px',
                fontWeight: 500,
                color: isDark ? '#94a3b8' : '#64748b',
                formatter: () => formatCompletionRate(counts),
              },
            },
          },
        },
      },
      tooltip: {
        theme: isDark ? 'dark' : 'light',
        y: { formatter: (val) => `${val} công việc` },
      },
    }),
    [isDark, counts],
  );

  return (
    <section className={`${panelClass} flex h-full flex-col justify-between`} aria-label={title}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {total} việc
          </span>
        </div>

        <div className="mt-3 flex h-52 items-center justify-center">
          {total > 0 ? (
            <div className="h-full w-full max-w-[260px]">
              <Chart options={options} series={series} type="donut" height="100%" />
            </div>
          ) : (
            <p className="text-center text-xs text-slate-400 dark:text-slate-500">
              Chưa có công việc để hiển thị biểu đồ.
            </p>
          )}
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        {PROGRESS_STATUSES.map((status) => {
          const count = counts?.[status.key] ?? 0;
          return (
            <div
              key={status.key}
              className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-slate-800/60"
            >
              <dt className="flex min-w-0 items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className={`size-2 shrink-0 rounded-full ${status.dotClass}`} aria-hidden="true" />
                <span className="truncate">{status.label}</span>
              </dt>
              <dd className="ml-2 shrink-0 font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {count}
                <span className="ml-1 font-normal text-slate-400 dark:text-slate-500">
                  ({formatPercentShare(count, total)})
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
