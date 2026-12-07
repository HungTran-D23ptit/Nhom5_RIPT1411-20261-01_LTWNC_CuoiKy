import { useEffect, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { useAuthContext } from 'app/contexts/auth/context';
import { PlaneFiltersPopover } from './components/PlaneDisplayFiltersPopover';
import { useProject } from './context/ProjectContext';
import { useVietnamDay } from 'src/features/shared/hooks/useVietnamDay';
import { getErrorMessage, getErrorStatus } from 'src/features/shared/types/api';
import { TimelineGrid, UnscheduledTasks } from 'src/features/work-timeline/TimelineBoard';
import { useTaskTimeline } from 'src/features/work-timeline/useTaskTimeline';
import {
  displayTimelineDate, EMPTY_TIMELINE_FILTERS, FIRST_TIMELINE_PAGES, getTimelinePeriod, isCalendarDay, moveTimelinePeriod, timelinePath,
} from 'src/features/work-timeline/timeline';

const button = 'inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-default disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800';
const panel = 'rounded-xl border border-slate-200 bg-white p-3 sm:p-4 dark:border-slate-700 dark:bg-slate-900';

function TimelinePagination({ label, meta, onPage }) {
  if (meta.totalPages <= 1 || meta.page > meta.totalPages) return null;
  return <nav aria-label={`Phân trang ${label}`} className="mt-3 flex flex-wrap items-center justify-end gap-2">
    <button type="button" className={button} aria-label={`Trang trước ${label}`} disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
      <ChevronLeftIcon className="size-4" aria-hidden="true" />
    </button>
    <span className="px-1 text-xs tabular-nums text-slate-600 dark:text-slate-300">Trang {meta.page} / {meta.totalPages}</span>
    <button type="button" className={button} aria-label={`Trang sau ${label}`} disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>
      <ChevronRightIcon className="size-4" aria-hidden="true" />
    </button>
  </nav>;
}

function TimelineError({ error, retry, reset }) {
  const { logout } = useAuthContext();
  const status = getErrorStatus(error);
  const message = {
    400: 'Kỳ hoặc tham số Timeline không hợp lệ.',
    401: 'Phiên đăng nhập đã hết. Hãy đăng nhập lại để xem Timeline.',
    403: 'Bạn không còn quyền xem Timeline của dự án này.',
    404: 'Không tìm thấy dự án hoặc Timeline của dự án này.',
  }[status] ?? getErrorMessage(error instanceof Error && !('isAxiosError' in error) ? error : null, 'Chưa tải được Timeline. Vui lòng thử lại.');
  return <div role="alert" className={`${panel} space-y-3 text-sm`}>
    <p>{message}</p>
    {status === 400 ? <button type="button" className={button} onClick={reset}>Đặt lại kỳ</button>
      : status === 401 ? <button type="button" className={button} onClick={logout}>Đăng nhập lại</button>
      : [403, 404].includes(status) ? <Link to="/projects/home" className={button}>Chọn dự án</Link>
      : <button type="button" className={button} onClick={retry}>Thử lại</button>}
  </div>;
}

function TimelinePeriod({ projectId, userId, view, anchor, today, filters, setFilters, setPeriod }) {
  const { myTasksRevision, reloadTaskAccess, setActiveModalIssue } = useProject();
  const [params, setParams] = useSearchParams();
  const [todayJump, setTodayJump] = useState(0);
  const [pagination, setPagination] = useState(() => ({ view, anchor, filters, pages: FIRST_TIMELINE_PAGES }));
  const sameSelection = pagination.view === view && pagination.anchor === anchor && pagination.filters === filters;
  const pages = sameSelection ? pagination.pages : FIRST_TIMELINE_PAGES;
  if (!sameSelection) setPagination({ view, anchor, filters, pages });
  const { data, taskLookup, loading, error, filterCount, retry } = useTaskTimeline({
    projectId, userId, view, anchor, revision: myTasksRevision, filters, pages,
  });
  const clearFilters = () => setFilters({ ...EMPTY_TIMELINE_FILTERS });
  const taskLink = (id) => {
    const next = new URLSearchParams(params);
    next.delete('title');
    next.set('task', id);
    return { search: next.toString() };
  };

  const status = getErrorStatus(error);
  useEffect(() => {
    if (![401, 403, 404].includes(status)) return;
    setActiveModalIssue(null);
    if (status === 403) reloadTaskAccess();
  }, [status, setActiveModalIssue, reloadTaskAccess]);

  useEffect(() => {
    if (![401, 403, 404].includes(status) || !params.has('task')) return;
    const next = new URLSearchParams(params);
    next.delete('task');
    next.delete('title');
    setParams(next, { replace: true });
  }, [params, setParams, status]);

  useEffect(() => {
    if (!data) return;
    const scheduled = Math.min(pages.scheduled, Math.max(1, data.scheduled.meta.totalPages));
    const unscheduled = Math.min(pages.unscheduled, Math.max(1, data.unscheduled.meta.totalPages));
    if (scheduled !== pages.scheduled || unscheduled !== pages.unscheduled) {
      setPagination({ view, anchor, filters, pages: { scheduled, unscheduled } });
    }
  }, [data, pages, view, anchor, filters]);

  const changePage = (group, page) => setPagination({ view, anchor, filters, pages: { ...pages, [group]: page } });
  const range = data?.range ?? getTimelinePeriod(view, anchor);
  const previous = moveTimelinePeriod(view, range, -1);
  const next = moveTimelinePeriod(view, range, 1);
  const filteredEmpty = 'Không có công việc khớp bộ lọc.';

  return <>
    <div className={`${panel} flex flex-wrap items-end justify-between gap-x-5 gap-y-3`}>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Phạm vi Timeline" className="flex gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
          {[['week', 'Tuần'], ['month', 'Tháng']].map(([value, label]) => <button key={value} type="button" aria-pressed={view === value}
            className="h-8 cursor-pointer rounded-md px-3 text-sm font-medium text-slate-600 focus-visible:outline-blue-600 aria-pressed:bg-white aria-pressed:text-slate-950 aria-pressed:shadow-xs dark:text-slate-300 dark:aria-pressed:bg-slate-700 dark:aria-pressed:text-white"
            onClick={() => setPeriod(value, anchor)}>{label}</button>)}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Kỳ trước" disabled={!isCalendarDay(previous)} className={`${button} px-2`} onClick={() => setPeriod(view, previous)}>
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Kỳ sau" disabled={!isCalendarDay(next)} className={`${button} px-2`} onClick={() => setPeriod(view, next)}>
            <ChevronRightIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
        <button type="button" className={button} onClick={() => { setPeriod(view, today); setTodayJump((value) => value + 1); }}>Hôm nay</button>
        <p className="whitespace-nowrap text-sm font-semibold tabular-nums" aria-live="polite">{displayTimelineDate(range.from)} – {displayTimelineDate(range.to)}</p>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <input type="search" aria-label="Tìm theo mã hoặc tên công việc" placeholder="Tìm theo mã hoặc tên…" maxLength={200} value={filters.q}
          onChange={(event) => setFilters({ ...filters, q: event.target.value })}
          className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-blue-600 focus:outline-hidden sm:w-48 dark:border-slate-700 dark:bg-slate-900" />
        <PlaneFiltersPopover timelineFilters={{ filters, setFilters, filterCount, clearFilters }} />
      </div>
    </div>
    {loading && <div role="status" className={`${panel} space-y-3 text-sm text-slate-600 dark:text-slate-300`}>
      <p>{filterCount ? 'Đang tải công việc để lọc…' : 'Đang tải Timeline…'}</p>
      <div aria-hidden="true" className="h-28 animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
    </div>}
    {error && <TimelineError error={error} retry={retry} reset={() => { setPeriod('week', today); retry(); }} />}
    {data && <>
      <section aria-labelledby="timeline-scheduled" className={panel}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="timeline-scheduled" className="font-semibold">Đã lên lịch <span className="ml-1 text-sm font-normal tabular-nums text-slate-500 dark:text-slate-400">({data.scheduled.meta.total})</span></h2>
          {Boolean(filterCount) && <button type="button" onClick={clearFilters} className="cursor-pointer rounded-sm text-sm font-medium text-blue-700 underline dark:text-blue-300">Xóa bộ lọc</button>}
        </div>
        <TimelineGrid items={data.scheduled.items} range={range} today={today} view={view} followToday={anchor === today} todayJump={todayJump} taskLookup={taskLookup} taskLink={taskLink}
          emptyText={filterCount ? filteredEmpty : 'Không có công việc đã lên lịch trong kỳ này.'} />
        <TimelinePagination label="đã lên lịch" meta={data.scheduled.meta} onPage={(page) => changePage('scheduled', page)} />
      </section>
      <section aria-labelledby="timeline-unscheduled" className={panel}>
        <h2 id="timeline-unscheduled" className="mb-3 font-semibold">Chưa lên lịch <span className="ml-1 text-sm font-normal tabular-nums text-slate-500 dark:text-slate-400">({data.unscheduled.meta.total})</span></h2>
        <UnscheduledTasks items={data.unscheduled.items} taskLookup={taskLookup} taskLink={taskLink}
          emptyText={filterCount ? filteredEmpty : 'Không có công việc chưa lên lịch.'} />
        <TimelinePagination label="chưa lên lịch" meta={data.unscheduled.meta} onPage={(page) => changePage('unscheduled', page)} />
      </section>
    </>}
  </>;
}

function ProjectTimeline({ projectId, userId }) {
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState(EMPTY_TIMELINE_FILTERS);
  const today = useVietnamDay();
  const requestedView = params.get('view');
  const requestedAnchor = params.get('anchor');
  const view = requestedView === 'month' ? 'month' : 'week';
  const requestedRange = isCalendarDay(requestedAnchor) ? getTimelinePeriod(view, requestedAnchor) : null;
  const anchor = requestedRange && isCalendarDay(requestedRange.from) && isCalendarDay(requestedRange.to) ? requestedAnchor : today;

  useEffect(() => {
    if (requestedView === view && requestedAnchor === anchor) return;
    const canonical = new URLSearchParams(params);
    canonical.set('view', view);
    canonical.set('anchor', anchor);
    setParams(canonical, { replace: true });
  }, [params, setParams, requestedView, requestedAnchor, view, anchor]);

  const setPeriod = (nextView, nextAnchor) => {
    if (!isCalendarDay(nextAnchor)) return;
    const next = new URLSearchParams(params);
    next.set('view', nextView);
    next.set('anchor', nextAnchor);
    if (next.toString() !== params.toString()) setParams(next);
  };

  return <TimelinePeriod projectId={projectId} userId={userId}
    view={view} anchor={anchor} today={today} filters={filters} setFilters={setFilters} setPeriod={setPeriod} />;
}

export default function TimelinePage() {
  const { projectId } = useParams();
  const { activeProjectId, currentUser } = useProject();
  const [params] = useSearchParams();
  if (!projectId && activeProjectId) return <Navigate to={{ pathname: timelinePath(activeProjectId), search: params.toString() }} replace />;

  return <div className="mx-auto max-w-screen-2xl space-y-4 p-3 sm:p-5 lg:p-6">
    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Timeline công việc</h1>
    {projectId ? <ProjectTimeline key={JSON.stringify([currentUser.id, projectId])} projectId={projectId} userId={currentUser.id} /> : (
      <div className={`${panel} space-y-3 text-sm`}>
        <p>Chọn dự án để xem Timeline công việc.</p>
        <Link to="/projects/home" className={button}>Chọn dự án</Link>
      </div>
    )}
  </div>;
}
