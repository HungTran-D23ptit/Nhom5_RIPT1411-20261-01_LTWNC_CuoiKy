import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TimelinePage from 'app/pages/projects/TimelinePage';
import { getProjectTaskTimelineApi } from 'api/board.api';
import {
  EMPTY_TIMELINE_FILTERS, FIRST_TIMELINE_PAGES, filterTimelinePage, getTimelineBar, getTimelineDays, getTimelinePeriod,
  getVisibleDependencies, isCalendarDay, moveTimelinePeriod,
} from './timeline';
import { useTaskTimeline } from './useTaskTimeline';

const project = vi.hoisted(() => ({
  activeProjectId: 'project', currentUser: { id: 'viewer' }, myTasksRevision: 0,
  reloadTaskAccess: vi.fn(), setActiveModalIssue: vi.fn(), members: [], labels: [],
  membersStatus: 'ready', labelsStatus: 'ready',
}));

vi.mock('api/board.api', () => ({ getProjectTaskTimelineApi: vi.fn() }));
vi.mock('app/contexts/auth/context', () => ({ useAuthContext: () => ({ logout: vi.fn() }) }));
vi.mock('app/pages/projects/context/ProjectContext', () => ({ useProject: () => project }));

const monday = '2024-02-26';
const anchor = '2024-02-29';
const scheduledTask = (id, title, properties = {}) => ({
  id, projectId: 'project', title, code: id.toUpperCase(), status: 'TODO', priority: 'MEDIUM',
  startDate: monday, dueDate: anchor, dependsOnTaskIds: [], scheduleIssues: [], ...properties,
});
const unscheduledTask = scheduledTask('unscheduled', 'Việc thiếu hạn', { dueDate: null, scheduleIssues: ['MISSING_DUE_DATE'] });

function paginate(rows, page, limit) {
  return { items: rows.slice((page - 1) * limit, page * limit), meta: { page, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit) } };
}

function timelineResponse(query, scheduled = [], unscheduled = []) {
  return { data: { success: true, data: {
    projectId: 'project', range: { ...getTimelinePeriod(query.view, query.anchor), timeZone: 'Asia/Ho_Chi_Minh' },
    scheduled: paginate(scheduled, query.page, query.limit),
    unscheduled: paginate(unscheduled, query.unscheduledPage, query.unscheduledLimit),
  } } };
}

function Location() {
  const { pathname, search } = useLocation();
  return <output aria-label="URL">{pathname}{search}</output>;
}

function renderTimeline(entry = `/projects/project/timeline?view=week&anchor=${anchor}`) {
  return render(<MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/projects/:projectId?/timeline" element={<TimelinePage />} />
  </Routes><Location /></MemoryRouter>);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.setSystemTime(new Date('2024-02-28T17:30:00Z'));
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Timeline dates and dependencies', () => {
  it('calculates leap-month and Monday-to-Sunday boundaries', () => {
    expect(isCalendarDay('2024-02-30')).toBe(false);
    expect(isCalendarDay(anchor)).toBe(true);
    const week = getTimelinePeriod('week', anchor);
    expect(week).toEqual({ from: monday, to: '2024-03-03' });
    expect(getTimelineDays(getTimelinePeriod('month', anchor))).toHaveLength(29);
    expect(moveTimelinePeriod('week', week, 1)).toBe('2024-03-04');
    expect(moveTimelinePeriod('month', { from: '2024-12-01' }, 1)).toBe('2025-01-01');
  });

  it('keeps inclusive bars and only connects visible prerequisites in the correct direction', () => {
    const range = getTimelinePeriod('week', anchor);
    const source = scheduledTask('source', 'Tiền đề', { startDate: '2024-02-01', dueDate: monday });
    const target = scheduledTask('target', 'Việc tiếp theo', { startDate: range.to, dueDate: '2024-03-18', dependsOnTaskIds: ['source', 'outside', 'unscheduled'] });
    const rows = [source, target, unscheduledTask].map((task) => ({ task, bar: getTimelineBar(task, range) }));
    expect(rows[0].bar).toEqual({ start: 0, end: 1, before: true, after: false });
    expect(rows[1].bar).toEqual({ start: 6, end: 7, before: false, after: true });
    expect(rows[2].bar).toBeNull();
    expect(getVisibleDependencies(rows)).toEqual([{ id: '["source","target"]', source: { ...rows[0].bar, row: 0 }, target: { ...rows[1].bar, row: 1 } }]);
  });

  it('combines multi-select filters, including legacy assignees on undated tasks', () => {
    const filters = { q: '  thiếu HẠN ', states: ['TODO', 'DONE'], priorities: ['high'], labels: ['label'], assignees: ['member'] };
    const match = { ...unscheduledTask, priority: 'HIGH', labelIds: ['label'], assigneeId: 'member' };
    expect(filterTimelinePage([match, { ...match, id: 'other', status: 'REVIEW' }], filters, 1).items).toEqual([match]);
  });
});

describe('Timeline screen', () => {
  it('renders effective dates, today, dependencies and separate undated tasks, then opens a task without losing the period', async () => {
    const source = scheduledTask('source', 'Tiền đề');
    const target = scheduledTask('target', 'Việc tiếp theo', { dependsOnTaskIds: ['source', 'outside'] });
    getProjectTaskTimelineApi.mockImplementation(async (_, query) => timelineResponse(query, [source, target], [unscheduledTask]));
    const { container } = renderTimeline();

    expect((await screen.findAllByText('Thiếu hạn chót')).length).toBeGreaterThan(0);
    const grid = screen.getByRole('region', { name: 'Lưới lịch công việc' });
    expect(within(grid).getByText('Hôm nay').closest('time')).toHaveAttribute('datetime', anchor);
    expect(container.querySelector('path[marker-end]')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'TARGET, 26/02/2024 – 29/02/2024, Cần làm' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: /Chưa lên lịch/ })).getByText('—')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /UNSCHEDULED.*Việc thiếu hạn/ }));
    expect(screen.getByLabelText('URL')).toHaveTextContent(`view=week&anchor=${anchor}&task=unscheduled`);
    fireEvent.click(screen.getByRole('button', { name: 'Tháng', exact: true }));
    await waitFor(() => expect(getProjectTaskTimelineApi).toHaveBeenLastCalledWith('project',
      expect.objectContaining({ view: 'month', anchor }), expect.anything()));
    fireEvent.click(screen.getByRole('button', { name: 'Kỳ sau' }));
    expect(screen.getByLabelText('URL')).toHaveTextContent('view=month&anchor=2024-03-01');
    await screen.findByRole('heading', { name: 'Đã lên lịch (2)' });
    fireEvent.click(screen.getByRole('button', { name: 'Hôm nay', exact: true }));
    expect(screen.getByLabelText('URL')).toHaveTextContent(`view=month&anchor=${anchor}`);
    await screen.findByRole('heading', { name: 'Đã lên lịch (2)' });
  });

  it('filters through later API pages and keeps the two server paginations independent', async () => {
    const scheduled = Array.from({ length: 100 }, (_, index) => scheduledTask(`row-${index}`, 'Việc thường'));
    scheduled.push(scheduledTask('match', 'Việc cần tìm'));
    const unscheduled = Array.from({ length: 21 }, (_, index) => ({ ...unscheduledTask, id: `undated-${index}`, code: `UT-${index}` }));
    getProjectTaskTimelineApi.mockImplementation(async (_, query) => timelineResponse(query, scheduled, unscheduled));
    renderTimeline();

    fireEvent.click(await screen.findByRole('button', { name: 'Trang sau chưa lên lịch' }));
    await waitFor(() => expect(getProjectTaskTimelineApi).toHaveBeenLastCalledWith('project',
      expect.objectContaining({ page: 1, unscheduledPage: 2, limit: 20 }), expect.anything()));
    expect(await screen.findByText('UT-20')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'cần tìm' } });
    expect(await screen.findByText('Việc cần tìm')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Đã lên lịch (1)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Chưa lên lịch (0)' })).toBeInTheDocument();
    expect(getProjectTaskTimelineApi).toHaveBeenLastCalledWith('project',
      { view: 'week', anchor, page: 2, unscheduledPage: 1, limit: 100, unscheduledLimit: 100 }, expect.anything());
    const calls = getProjectTaskTimelineApi.mock.calls.length;
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'MATCH' } });
    expect(screen.getByText('Việc cần tìm')).toBeInTheDocument();
    expect(getProjectTaskTimelineApi).toHaveBeenCalledTimes(calls);
  });

  it('normalizes an invalid calendar date and hides linked detail when project access is lost', async () => {
    getProjectTaskTimelineApi.mockRejectedValue({ statusCode: 403, message: 'Forbidden' });
    renderTimeline('/projects/project/timeline?view=month&anchor=2024-02-30&task=old');
    expect(await screen.findByRole('alert')).toHaveTextContent('Bạn không còn quyền');
    await waitFor(() => {
      expect(screen.getByLabelText('URL')).toHaveTextContent(`view=month&anchor=${anchor}`);
      expect(screen.getByLabelText('URL')).not.toHaveTextContent('task=');
    });
    expect(project.reloadTaskAccess).toHaveBeenCalledOnce();
    expect(screen.queryByRole('heading', { name: /Đã lên lịch/ })).not.toBeInTheDocument();
  });
});

describe('Timeline read lifecycle', () => {
  it('aborts the old project request and ignores late results', async () => {
    const options = { projectId: 'old', userId: 'viewer', view: 'week', anchor, revision: 0, filters: EMPTY_TIMELINE_FILTERS, pages: FIRST_TIMELINE_PAGES };
    let finishOld;
    getProjectTaskTimelineApi.mockImplementation((id, query) => id === 'old'
      ? new Promise((resolve) => { finishOld = () => resolve(timelineResponse(query, [scheduledTask('old', 'Việc cũ')])); })
      : Promise.resolve(timelineResponse(query, [scheduledTask('current', 'Việc đang xem')])));
    const { result, rerender } = renderHook(useTaskTimeline, { initialProps: options });
    const oldSignal = getProjectTaskTimelineApi.mock.calls[0][2].signal;
    rerender({ ...options, projectId: 'current' });
    await waitFor(() => expect(result.current.data?.scheduled.items[0].id).toBe('current'));
    await act(async () => finishOld());
    expect(oldSignal.aborted).toBe(true);
    expect(result.current.data.scheduled.items[0].id).toBe('current');
  });

  it('withholds partial filtered results when a later page fails and retries the whole read', async () => {
    const scheduled = Array.from({ length: 101 }, (_, index) => scheduledTask(`row-${index}`, 'Việc thường'));
    let failNextPage = true;
    getProjectTaskTimelineApi.mockImplementation(async (_, query) => {
      if (query.page === 2 && failNextPage) throw new Error('Fixture error');
      return timelineResponse(query, scheduled);
    });
    const { result } = renderHook(useTaskTimeline, { initialProps: {
      projectId: 'project', userId: 'viewer', view: 'week', anchor, revision: 0,
      filters: { ...EMPTY_TIMELINE_FILTERS, q: 'ROW-100' }, pages: FIRST_TIMELINE_PAGES,
    } });
    await waitFor(() => expect(result.current.error).toBeDefined());
    expect(result.current.data).toBeUndefined();
    failNextPage = false;
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.data?.scheduled.items[0].id).toBe('row-100'));
  });

  it('invalidates filtered data after a task change and uses the effective due date from the new response', async () => {
    const options = { projectId: 'project', userId: 'viewer', view: 'week', anchor, revision: 0,
      filters: { ...EMPTY_TIMELINE_FILTERS, q: 'task' }, pages: FIRST_TIMELINE_PAGES };
    getProjectTaskTimelineApi.mockImplementationOnce(async (_, query) => timelineResponse(query, [scheduledTask('task', 'Công việc')]))
      .mockImplementationOnce(async (_, query) => timelineResponse(query, [scheduledTask('task', 'Công việc', { dueDate: '2024-03-02' })]));
    const { result, rerender } = renderHook(useTaskTimeline, { initialProps: options });
    await waitFor(() => expect(result.current.data?.scheduled.items[0].dueDate).toBe(anchor));
    rerender({ ...options, revision: 1 });
    await waitFor(() => expect(result.current.data?.scheduled.items[0].dueDate).toBe('2024-03-02'));
  });
});
