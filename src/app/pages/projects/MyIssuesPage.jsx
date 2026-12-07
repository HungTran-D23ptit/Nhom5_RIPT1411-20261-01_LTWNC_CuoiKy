import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { kanbanErrorMessage, errorStatus } from 'src/features/kanban/errors';
import { MyTaskFilters } from 'src/features/my-tasks/MyTaskFilters';
import { MyTaskStats, MyTaskTable } from 'src/features/my-tasks/MyTaskResults';
import { myTasksApiQuery, myTasksPath, myTasksScopeParams, readMyTasksFilters } from 'src/features/my-tasks/myTasksQuery';
import { useMyTaskLabels } from 'src/features/my-tasks/useMyTaskLabels';
import { useMyTasks, useVietnamDay } from 'src/features/my-tasks/useMyTasks';
import { Pager } from 'src/features/shared/components/Pager';
import { useProject } from './context/ProjectContext';

const button = 'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-[#131b2e] dark:hover:bg-slate-800';
const currentButton = ' aria-pressed:border-blue-300 aria-pressed:bg-blue-50 aria-pressed:text-blue-800 dark:aria-pressed:border-blue-800 dark:aria-pressed:bg-blue-950 dark:aria-pressed:text-blue-200';
const retryButton = 'font-medium underline';
const unavailable = (error) => [403, 404].includes(errorStatus(error));

export default function MyIssuesPage() {
  const project = useProject();
  if (!project.currentUser.id) return <p role="status" className="p-6 text-sm">Đang tải phiên đăng nhập…</p>;
  return <MyTasks key={project.currentUser.id} project={project} />;
}

function MyTasks({ project }) {
  const { projectId: scopeProjectId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const filters = readMyTasksFilters(params);
  const { q, due, page } = filters;
  const filterProjectId = scopeProjectId ? '' : params.get('project') || '';
  const effectiveProjectId = scopeProjectId || filterProjectId;
  const today = useVietnamDay();
  const [draft, setDraft] = useState({ query: q, value: q });
  const [refresh, setRefresh] = useState(0);
  const [labelProjectChoice, setLabelProjectChoice] = useState('');
  if (draft.query !== q) setDraft({ query: q, value: q });
  const search = draft.query === q ? draft.value : q;
  const pendingSearch = search.trim() !== q.trim();
  const query = myTasksApiQuery(filters, today);
  const revision = `${project.myTasksRevision}:${refresh}:${today}`;
  const { list, error, loading, progress, stats, statsError, retryStats } = useMyTasks({
    userId: project.currentUser.id, scopeProjectId, filterProjectId, page, query, undated: due === 'undated', revision,
  });

  const { refreshWorkspaceData, reloadTaskAccess } = project;
  useEffect(() => {
    if (effectiveProjectId && unavailable(error)) {
      void refreshWorkspaceData();
      if (effectiveProjectId === project.activeProjectId) reloadTaskAccess();
    }
  }, [effectiveProjectId, error, project.activeProjectId, refreshWorkspaceData, reloadTaskAccess]);

  const workspaceNames = new Map(project.workspaces.map((item) => [item._id, item.name]));
  const projects = project.projects.map((item) => ({
    id: item._id,
    name: item.name || item._id,
    workspace: workspaceNames.get(item.workspaceId),
  }));
  const projectsById = new Map(projects.map((item) => [item.id, item]));
  const projectOptions = projects.map((item) => ({ ...item, name: item.workspace ? `${item.name} · ${item.workspace}` : item.name }));
  const currentProjectId = scopeProjectId || (projectsById.has(project.activeProjectId) ? project.activeProjectId : '') || projects[0]?.id || '';
  const labelProjectId = effectiveProjectId || (projectsById.has(labelProjectChoice) ? labelProjectChoice : currentProjectId);
  const activeProjectLabels = project.activeProjectId;
  const labelProjects = [labelProjectId, ...(list?.items ?? []).filter((row) => row.labelIds?.length).map((row) => row.projectId)];
  const { catalogs, retryCatalog } = useMyTaskLabels({
    userId: project.currentUser.id, revision,
    projectIds: unavailable(error) ? [] : labelProjects.filter((id) => id !== activeProjectLabels),
  });
  const labelsForProject = (id) => id === activeProjectLabels
    ? (project.labelsStatus === 'ready' ? { items: project.labels } : project.labelsError ? { error: project.labelsError } : undefined)
    : catalogs.get(id);

  useEffect(() => {
    if (!pendingSearch) return;
    const timer = setTimeout(() => {
      setParams((previous) => {
        const next = new URLSearchParams(previous);
        if (search.trim()) next.set('q', search.trim());
        else next.delete('q');
        next.delete('page');
        return next;
      }, { replace: true, state });
    }, 300);
    return () => clearTimeout(timer);
  }, [pendingSearch, search, setParams, state]);

  const lastPage = list ? Math.max(1, list.meta.totalPages) : page;
  useEffect(() => {
    if (page <= lastPage || pendingSearch) return;
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (lastPage === 1) next.delete('page');
      else next.set('page', String(lastPage));
      return next;
    }, { replace: true, state });
  }, [lastPage, page, pendingSearch, setParams, state]);

  const changeParams = (change) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    next.delete('page');
    change(next);
    return next;
  }, { state });
  const setFilter = (key, value) => changeParams((next) => {
    if (value) next.set(key, value);
    else next.delete(key);
  });
  const toggleFilter = (key, value) => changeParams((next) => {
    const current = new Set(next.getAll(key));
    if (current.has(value)) current.delete(value);
    else current.add(value);
    next.delete(key);
    for (const id of current) next.append(key, id);
  });
  const clearFilters = () => {
    setDraft({ query: q, value: '' });
    changeParams((next) => {
      for (const key of ['q', 'project', 'status', 'labelId', 'due']) next.delete(key);
    });
  };
  const retainedLabels = (id) => {
    if (!id || id === effectiveProjectId) return filters.labels;
    const known = labelsForProject(id)?.items ?? [];
    return filters.labels.filter((value) => known.some((label) => label.id === value));
  };
  const scopeParams = (id) => {
    const next = myTasksScopeParams(params, retainedLabels(id));
    if (search.trim()) next.set('q', search.trim());
    else next.delete('q');
    return next;
  };
  const setFilterProject = (id) => {
    const next = scopeParams(id);
    if (id) next.set('project', id);
    setParams(next);
  };
  const switchScope = (id, clearDenied = false) => {
    const next = scopeParams(id);
    if (clearDenied) next.delete('labelId');
    navigate({ pathname: myTasksPath(id), search: next.toString() });
  };
  const taskLink = (task) => {
    const next = scopeProjectId === task.projectId ? new URLSearchParams(params) : scopeParams(task.projectId);
    next.set('task', task.id);
    return { pathname: myTasksPath(task.projectId), search: next.toString() };
  };
  const refreshAll = () => {
    setRefresh((value) => value + 1);
    void refreshWorkspaceData();
    void project.refreshLabels();
  };
  const hasFilters = Boolean(search.trim() || filterProjectId || filters.states.length || filters.labels.length || due !== 'all');
  const scopeName = scopeProjectId ? projectsById.get(scopeProjectId)?.name || 'Dự án đang xem' : 'Tất cả dự án';
  const busy = pendingSearch || loading || page > lastPage;

  return <div className="mx-auto max-w-[100rem] space-y-5 px-3 py-5 sm:px-6 lg:py-7">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-semibold">Việc của tôi</h1>
      <div className="flex flex-wrap items-center gap-2" aria-label="Phạm vi công việc" role="group">
        <button type="button" className={button + currentButton} aria-pressed={!scopeProjectId}
          onClick={() => scopeProjectId && switchScope('')}>Tất cả dự án</button>
        <button type="button" className={button + currentButton} aria-pressed={Boolean(scopeProjectId)} disabled={!currentProjectId}
          onClick={() => !scopeProjectId && switchScope(currentProjectId)}>Dự án đang xem</button>
        <button type="button" className={button} onClick={refreshAll}>Làm mới</button>
      </div>
    </header>

    <section aria-labelledby="my-tasks-stats" className="space-y-2">
      <h2 id="my-tasks-stats" className="text-sm font-semibold">Chỉ số cá nhân <span className="font-normal text-slate-500 dark:text-slate-400">· {scopeName}</span></h2>
      {stats ? <MyTaskStats stats={stats} /> : statsError ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">
        Không tải được chỉ số cá nhân. {filterProjectId && !scopeProjectId && <button type="button" className={retryButton} onClick={retryStats}>Thử lại</button>}
      </p> : <div role="status" className="rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800">Đang tải chỉ số cá nhân…</div>}
    </section>

    <section aria-label="Danh sách việc của tôi" className="space-y-3">
      <MyTaskFilters search={search} onSearch={(value) => setDraft({ query: q, value })} filters={filters}
        setFilter={setFilter} toggleFilter={toggleFilter} clearFilters={clearFilters} hasFilters={hasFilters}
        projects={projectOptions} scopeProjectId={scopeProjectId} filterProjectId={filterProjectId} setFilterProject={setFilterProject}
        labelProjectId={labelProjectId} setLabelProject={setLabelProjectChoice}
        labelCatalog={unavailable(error) ? { error } : labelsForProject(labelProjectId)}
        retryLabels={() => labelProjectId === activeProjectLabels ? project.refreshLabels() : retryCatalog(labelProjectId)} />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131b2e]" aria-busy={busy}>
        {busy ? <p role="status" className="p-4 text-sm text-slate-600 dark:text-slate-300">
          {due === 'undated' && progress?.totalPages > 1 && !pendingSearch
            ? `Đang tìm công việc chưa có hạn (${progress.page}/${progress.totalPages} trang)…` : 'Đang tải công việc…'}
        </p> : error ? <p role="alert" className="p-4 text-sm text-red-700 dark:text-red-300">
          {effectiveProjectId && unavailable(error) ? 'Bạn không còn quyền xem dự án này hoặc dự án không còn tồn tại.' : kanbanErrorMessage(error)}{' '}
          {effectiveProjectId && unavailable(error)
            ? <button type="button" className={retryButton} onClick={() => switchScope('', true)}>Về tất cả dự án</button>
            : <button type="button" className={retryButton} onClick={refreshAll}>Thử lại</button>}
        </p> : list?.items.length ? <>
          <MyTaskTable items={list.items} projects={projectsById} showProject={!scopeProjectId} labelsForProject={labelsForProject} taskLink={taskLink} />
          <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-800">
            <Pager meta={list.meta} page={page} onChange={(nextPage) => setFilter('page', nextPage === 1 ? '' : String(nextPage))} />
          </div>
        </> : list && <div className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
          {stats?.totalTasks === 0 || !hasFilters ? 'Bạn chưa có công việc được giao.' : 'Không có công việc phù hợp.'}
          {hasFilters && <button type="button" className="ml-2 text-blue-700 underline dark:text-blue-300" onClick={clearFilters}>Xóa bộ lọc</button>}
        </div>}
      </div>
    </section>
  </div>;
}
