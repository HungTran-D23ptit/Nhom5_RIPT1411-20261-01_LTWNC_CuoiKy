import { useEffect, useId, useRef } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { Link } from 'react-router';
import { STATUS_GROUPS } from 'src/features/kanban/constants';
import { displayTimelineDate, getTimelineBar, getTimelineDays, getVisibleDependencies } from './timeline';

const ROW_HEIGHT = 56;
const COLUMN_UNIT = 80;
const BAR_INSET = 0.07;
const issueLabels = {
  MISSING_START_DATE: 'Thiếu ngày bắt đầu',
  MISSING_DUE_DATE: 'Thiếu hạn chót',
  INVALID_DATE_ORDER: 'Hạn trước ngày bắt đầu',
};
const badgeStyles = {
  TODO: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300',
  IN_PROGRESS: 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-300',
  REVIEW: 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-300',
  DONE: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300',
};
const barStyles = {
  TODO: 'border-amber-500 bg-amber-200 text-amber-950 dark:bg-amber-800 dark:text-amber-50',
  IN_PROGRESS: 'border-blue-500 bg-blue-200 text-blue-950 dark:bg-blue-800 dark:text-blue-50',
  REVIEW: 'border-violet-500 bg-violet-200 text-violet-950 dark:bg-violet-800 dark:text-violet-50',
  DONE: 'border-emerald-500 bg-emerald-200 text-emerald-950 dark:bg-emerald-800 dark:text-emerald-50',
};

function statusLabel(status) {
  return Object.hasOwn(STATUS_GROUPS, status) ? STATUS_GROUPS[status].label : status || 'Chưa rõ trạng thái';
}

function StatusBadge({ status }) {
  const color = Object.hasOwn(badgeStyles, status) ? badgeStyles[status] : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200';
  return <span title={statusLabel(status)} className={`max-w-28 truncate rounded-full px-2 py-0.5 text-[11px] font-medium ${color}`}>{statusLabel(status)}</span>;
}

function TaskName({ task, taskLink }) {
  const name = task.title || task.code || 'Công việc chưa có tên';
  return <Link to={taskLink(task.id)} title={name}
    className="flex min-w-0 items-baseline gap-1.5 rounded-sm text-sm font-semibold text-slate-900 hover:text-blue-700 hover:underline focus-visible:outline-blue-600 dark:text-slate-100 dark:hover:text-blue-300">
    {task.code && task.code !== name && <span className="max-w-[42%] shrink-0 truncate text-xs font-medium text-slate-500 dark:text-slate-400">{task.code}</span>}
    <span className="truncate">{name}</span>
  </Link>;
}

function DependencyLinks({ task, taskLookup, taskLink }) {
  const dependencies = task.dependsOnTaskIds ?? [];
  if (!dependencies.length) return null;
  return <Popover>
    <PopoverButton aria-label={`Phụ thuộc của ${task.code || task.title || task.id}`}
      className="cursor-pointer whitespace-nowrap rounded-sm text-[11px] text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-300">
      Phụ thuộc ({dependencies.length})
    </PopoverButton>
    <PopoverPanel anchor="bottom start" className="z-[60] max-h-64 max-w-[min(20rem,90vw)] overflow-auto rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-lg [--anchor-gap:0.5rem] dark:border-slate-700 dark:bg-slate-900">
      {({ close }) => <>
        <p className="mb-2 font-semibold">Phụ thuộc vào</p>
        <ul className="space-y-1.5">
          {dependencies.map((id) => {
            const prerequisite = taskLookup.get(id);
            return <li key={id} className="break-words">
              <Link to={taskLink(id)} onClick={() => close()} className="text-blue-700 underline dark:text-blue-300">
                {[...new Set([prerequisite?.code, prerequisite?.title].filter(Boolean))].join(' · ') || id}
              </Link>
            </li>;
          })}
        </ul>
      </>}
    </PopoverPanel>
  </Popover>;
}

function DependencyArrows({ rows, days }) {
  const marker = useId();
  const edges = getVisibleDependencies(rows);
  if (!edges.length) return null;
  return <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full text-slate-600 dark:text-slate-300"
    viewBox={`0 0 ${days * COLUMN_UNIT} ${rows.length * ROW_HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <marker id={marker} viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
        <path d="M0 0 L8 4 L0 8 Z" fill="currentColor" />
      </marker>
    </defs>
    {edges.map(({ id, source, target }) => {
      const startX = (source.end - BAR_INSET) * COLUMN_UNIT;
      const startY = (source.row + 0.5) * ROW_HEIGHT;
      const endX = (target.start + BAR_INSET) * COLUMN_UNIT;
      const endY = (target.row + 0.5) * ROW_HEIGHT;
      return <path key={id} markerEnd={`url(#${marker})`} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke"
        d={`M${startX},${startY} C${startX + 24},${startY} ${endX - 24},${endY} ${endX},${endY}`} />;
    })}
  </svg>;
}

export function TimelineGrid({ items, range, today, view, followToday, todayJump, taskLookup, taskLink, emptyText }) {
  const viewport = useRef(null);
  const fixedHeading = useRef(null);
  const currentDay = useRef(null);
  const days = getTimelineDays(range);
  const rows = items.map((task) => ({ task, bar: getTimelineBar(task, range) }));
  const todayIndex = days.findIndex(({ date }) => date === today);
  const grid = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };
  const labelWidth = 'clamp(10rem, 25vw, 16rem)';
  const minTrackWidth = days.length * (view === 'week' ? 76 : 46);
  const columnStyle = { minWidth: `calc(${labelWidth} + ${minTrackWidth}px)`, gridTemplateColumns: `${labelWidth} minmax(${minTrackWidth}px, 1fr)` };
  const head = 'border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900';

  useEffect(() => {
    const container = viewport.current;
    const marker = currentDay.current;
    if (!followToday || !marker || !container || !fixedHeading.current) return;
    const rect = container.getBoundingClientRect();
    const dayRect = marker.getBoundingClientRect();
    const fixedWidth = fixedHeading.current.offsetWidth;
    const center = rect.left + fixedWidth + (container.clientWidth - fixedWidth) / 2;
    container.scrollLeft += dayRect.left + dayRect.width / 2 - center;
  }, [followToday, todayJump, today, range.from, range.to]);

  return <div ref={viewport} role="region" aria-label="Lưới lịch công việc" tabIndex={0}
    className="max-h-[min(34rem,65vh)] overflow-auto rounded-lg border border-slate-200 focus-visible:outline-blue-600 dark:border-slate-700">
    <div className="grid" style={columnStyle}>
      <div ref={fixedHeading} className={`sticky top-0 left-0 z-40 flex h-12 items-center border-r px-3 text-xs font-semibold ${head}`}>Công việc</div>
      <div className={`sticky top-0 z-30 grid h-12 ${head}`} style={grid}>
        {days.map(({ date, weekday, day, weekend }) => <time key={date} ref={today === date ? currentDay : undefined} dateTime={date}
          title={displayTimelineDate(date)} aria-current={today === date ? 'date' : undefined}
          className={`flex min-w-0 flex-col items-center justify-center border-r border-slate-200 text-xs tabular-nums dark:border-slate-700 ${today === date
            ? 'bg-amber-100 font-semibold text-amber-950 dark:bg-amber-900 dark:text-amber-100'
            : weekend ? 'text-slate-500 dark:text-slate-400' : 'text-slate-700 dark:text-slate-200'}`}>
          <span className="text-[10px]">{today === date ? 'Hôm nay' : weekday}</span>
          <span className="font-semibold">{day}</span>
        </time>)}
      </div>
      <div className="sticky left-0 z-20 border-r border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
          {rows.map(({ task }) => <div key={task.id} style={{ height: ROW_HEIGHT }} className="flex min-w-0 flex-col justify-center gap-1 border-b border-slate-200 px-3 dark:border-slate-700">
            <TaskName task={task} taskLink={taskLink} />
            <div className="flex items-center gap-1.5">
              <StatusBadge status={task.status} />
              <DependencyLinks task={task} taskLookup={taskLookup} taskLink={taskLink} />
            </div>
          </div>)}
      </div>
      <div className="relative min-h-14">
          <div className="pointer-events-none absolute inset-0 grid" style={grid} aria-hidden="true">
            {days.map(({ date, weekend }) => <div key={date} className={`border-r border-slate-200/80 dark:border-slate-700/80 ${weekend ? 'bg-slate-100/60 dark:bg-slate-800/50' : ''}`} />)}
          </div>
          {todayIndex >= 0 && <div aria-hidden="true" style={{ left: `${(todayIndex + 0.5) / days.length * 100}%` }}
            className="pointer-events-none absolute inset-y-0 z-10 border-l-2 border-dashed border-amber-600/80 dark:border-amber-400/80" />}
          <DependencyArrows rows={rows} days={days.length} />
          {rows.map(({ task, bar }) => {
            const dates = `${displayTimelineDate(task.startDate)} – ${displayTimelineDate(task.dueDate)}`;
            const color = Object.hasOwn(barStyles, task.status) ? barStyles[task.status] : 'border-slate-400 bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100';
            return <div key={task.id} style={{ height: ROW_HEIGHT }} className="relative flex items-center border-b border-slate-200/80 dark:border-slate-700/80">
              {bar && <Link to={taskLink(task.id)}
                aria-label={`${task.code || task.title || task.id}, ${dates}, ${statusLabel(task.status)}`}
                title={`${task.title || task.code || task.id} · ${dates}${bar.before || bar.after ? ' · Tiếp tục ngoài kỳ' : ''}`}
                style={{ left: `${(bar.start + BAR_INSET) / days.length * 100}%`, width: `${(bar.end - bar.start - 2 * BAR_INSET) / days.length * 100}%` }}
                className={`absolute z-[11] flex h-7 min-w-0 items-center gap-1 overflow-hidden border px-1.5 text-[11px] font-semibold tabular-nums shadow-xs transition-[filter] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-blue-700 ${color} ${bar.before ? 'rounded-l-none border-l-2 border-l-dashed' : 'rounded-l-md'} ${bar.after ? 'rounded-r-none border-r-2 border-r-dashed' : 'rounded-r-md'}`}>
                {bar.before && <span aria-hidden="true">‹</span>}
                <span aria-hidden="true" className="flex-1 truncate">{task.code || task.title || 'Mở'}</span>
                {bar.after && <span aria-hidden="true">›</span>}
              </Link>}
            </div>;
          })}
      </div>
    </div>
    {!rows.length && <p className="px-4 py-8 text-sm text-slate-600 dark:text-slate-400">{emptyText}</p>}
  </div>;
}

export function UnscheduledTasks({ items, taskLink, taskLookup, emptyText }) {
  if (!items.length) return <p className="rounded-lg border border-slate-200 px-4 py-6 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400">{emptyText}</p>;
  return <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
    <table className="w-full table-fixed text-left text-sm xl:min-w-[44rem]">
      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
        <tr>
          <th scope="col" className="px-3 py-2.5 xl:w-1/3">Công việc</th>
          <th scope="col" className="w-28 px-3 py-2.5 sm:w-32">Trạng thái</th>
          <th scope="col" className="hidden w-28 px-3 py-2.5 xl:table-cell">Ngày bắt đầu</th>
          <th scope="col" className="hidden w-28 px-3 py-2.5 xl:table-cell">Hạn chót</th>
          <th scope="col" className="hidden min-w-32 px-3 py-2.5 xl:table-cell">Lý do</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
        {items.map((task) => {
          const start = displayTimelineDate(task.startDate);
          const due = displayTimelineDate(task.dueDate);
          const reasons = (task.scheduleIssues ?? []).map((issue) => <span className="block" key={issue}>{Object.hasOwn(issueLabels, issue) ? issueLabels[issue] : issue}</span>);
          return <tr key={task.id}>
            <td className="px-3 py-2.5">
              <TaskName task={task} taskLink={taskLink} />
              <DependencyLinks task={task} taskLookup={taskLookup} taskLink={taskLink} />
              <div className="mt-1.5 space-y-0.5 text-xs xl:hidden">
                <p className="text-slate-600 tabular-nums dark:text-slate-400">Bắt đầu {start} · Hạn {due}</p>
                <p className="text-amber-800 dark:text-amber-300">{reasons}</p>
              </div>
            </td>
            <td className="px-3 py-2.5 align-top xl:align-middle"><StatusBadge status={task.status} /></td>
            <td className="hidden px-3 py-2.5 tabular-nums xl:table-cell">{start}</td>
            <td className="hidden px-3 py-2.5 tabular-nums xl:table-cell">{due}</td>
            <td className="hidden px-3 py-2.5 text-xs text-amber-800 xl:table-cell dark:text-amber-300">{reasons}</td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}
