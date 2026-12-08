import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { daysUntilDue, STATUS_GROUPS } from 'src/features/kanban/constants';
import { errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { getListSections } from 'src/features/kanban/taskList';
import { useListChecklistProgress } from 'src/features/kanban/hooks/useListChecklistProgress';
import { Pager } from 'src/features/shared/components/Pager';
import { useVirtualList } from 'src/features/shared/hooks/useVirtualList';
import { assigneeIds, eligibleAssignees, priorities } from 'src/features/work-task/taskFields';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import ProjectPermissionGuard from 'middleware/ProjectPermissionGuard';
import { PlaneDropdown } from './components/PlaneDropdown';
import { PlanePriorityIcon } from './components/PlanePriorityIcon';
import { PlaneStatusIcon } from './components/PlaneStatusIcon';
import PlaneAvatar from './components/PlaneAvatar';
import WorkTaskBadges from './components/work-task/WorkTaskBadges';
import { useWorkTaskBadges } from './components/work-task/useWorkTaskBadges';

export default function ListPage() {
  const { activeProjectId, currentUser, taskFilters } = useProject();
  const { listQuery, listPage, filters } = taskFilters;
  const scope = JSON.stringify([activeProjectId, currentUser.id, listQuery, listPage, filters.priorities]);
  return <ProjectTaskList key={scope} />;
}

function listDate(date, fallback) {
  return date ? <time dateTime={date}>{date.split('-').reverse().join('/')}</time> : fallback;
}

function groupTitle(group, groupBy, names) {
  const { key, hasDueDate } = group;
  if (groupBy === 'dueDate') return listDate(key, 'Chưa có hạn');
  const label = {
    priority: priorities[key] || key || 'Không ưu tiên',
    status: STATUS_GROUPS[key]?.label || key || 'Chưa xác định',
    assignee: key ? names.get(key) || key : 'Chưa giao',
  }[groupBy];
  return hasDueDate ? label : `${label} · Chưa có hạn`;
}

function ProjectTaskList() {
  const {
    activeProjectId,
    taskDataRevision,
    columns,
    filteredIssues,
    taskFilters,
    list,
    taskRowsLoading,
    taskRowsError,
    retryTaskRows,
    members,
    setActiveModalIssue,
    moveTask,
    updateIssue,
    permissionsForTask,
    role,
    canWriteTasks,
    canCreateTasks,
    setIsCreateModalOpen,
    canDeleteTasks,
    requestTaskDeletion,
    bulkUpdateIssues,
    isManagingColumns,
    isPlacingTask,
    checklistProgressByTask,
    rememberChecklist,
    hasProjectPermission,
    isProjectClosed,
  } = useProject();

  const checkPerm = (perm) =>
    typeof hasProjectPermission === 'function' ? hasProjectPermission(perm) : true;
  const canUpdateTask =
    canWriteTasks &&
    checkPerm(PROJECT_PERMISSION.TASK_UPDATE) &&
    !isProjectClosed;
  const canReopenTask =
    checkPerm(PROJECT_PERMISSION.TASK_REOPEN) && !isProjectClosed;
  const canDeleteTask =
    canDeleteTasks &&
    checkPerm(PROJECT_PERMISSION.TASK_DELETE) &&
    !isProjectClosed;
  const canBulkSelect = canUpdateTask || canDeleteTask;

  const [selected, setSelectedIssueIds] = useState([]);
  const selectedIssueIds = selected.filter((id) => filteredIssues.some((issue) => issue.id === id));
  const { listOrder, listPage, setListPage, filterCount, clearFilters, dueDateError } = taskFilters;
  const queryStatus = errorStatus(taskRowsError);
  const badges = useWorkTaskBadges(
    list?.items.length ? activeProjectId : '',
    taskDataRevision,
  );
  const { errors: checklistErrors, retryChecklist } = useListChecklistProgress({
    projectId: activeProjectId, rows: filteredIssues, cache: checklistProgressByTask,
    rememberChecklist, refreshRows: retryTaskRows,
  });
  const removeSelection = (ids) => setSelectedIssueIds((current) => current.filter((id) => !ids.includes(id)));

  const toggleSelectAll = () => {
    if (selectedIssueIds.length === filteredIssues.length) {
      setSelectedIssueIds([]);
    } else {
      setSelectedIssueIds(filteredIssues.map((i) => i.id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIssueIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const columnDropdownOptions = columns.map((col) => ({
    value: col.id,
    label: col.title,
    sublabel: col.wipLimit ? `Giới hạn: ${col.wipLimit} thẻ` : 'Không giới hạn',
    badge: col.id.replace('col-', '').toUpperCase(),
    icon: <PlaneStatusIcon stateGroup={col.statusGroup} />,
  }));

  const priorityDropdownOptions = [
    {
      value: 'urgent',
      label: 'Urgent',
      sublabel: 'Khẩn cấp - Cần làm ngay',
      badge: 'URG',
      icon: <PlanePriorityIcon priority="urgent" />,
    },
    {
      value: 'high',
      label: 'High',
      sublabel: 'Ưu tiên cao',
      badge: 'HI',
      icon: <PlanePriorityIcon priority="high" />,
    },
    {
      value: 'medium',
      label: 'Medium',
      sublabel: 'Ưu tiên trung bình',
      badge: 'MED',
      icon: <PlanePriorityIcon priority="medium" />,
    },
    {
      value: 'low',
      label: 'Low',
      sublabel: 'Ưu tiên thấp',
      badge: 'LOW',
      icon: <PlanePriorityIcon priority="low" />,
    },
    { value: 'none', label: 'Không ưu tiên', icon: <PlanePriorityIcon priority="none" /> },
  ];

  const assigneeDropdownOptions = eligibleAssignees(members).map((m) => ({
    value: m.id,
    label: m.name,
    sublabel: m.email || m.role,
    badge: m.role?.slice(0, 3).toUpperCase() || 'MEM',
    icon: <PlaneAvatar user={m} size="w-5 h-5" />,
  }));

  const names = new Map(members.map(({ id, name }) => [id, name]));
  const sections = getListSections(filteredIssues, list?.groups ?? []);
  const virtualRows = useMemo(() => {
    const rows = [];
    for (const section of sections) {
      if (section.count > 0) {
        rows.push({ type: 'group', key: `group-${section.offset ?? section.key ?? 'all'}`, section });
      }
      for (const issue of section.items) {
        rows.push({ type: 'issue', key: issue.id, issue });
      }
    }
    return rows;
  }, [sections]);
  const {
    containerRef: listScrollRef,
    onScroll: handleListScroll,
    topPadding,
    bottomPadding,
    visibleItems: visibleVirtualRows,
  } = useVirtualList({
    items: virtualRows,
    itemHeight: 54,
    overscan: 12,
    defaultViewportHeight: 640,
  });
  const totalColSpan = 8 + (canBulkSelect ? 1 : 0) + (canDeleteTask ? 1 : 0);

  if (!activeProjectId) return <section className="p-6 text-sm">
    Chưa chọn dự án. <Link className="font-medium underline" to="/projects/home">Đi tới trang dự án</Link>
  </section>;

  return (
    <ProjectPermissionGuard permissions={[PROJECT_PERMISSION.TASK_READ]}>
    <div className="h-full w-full overflow-auto p-4 lg:p-6 bg-[#f8fafc] dark:bg-[#0c111d] pb-40 select-none">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc]">
            {filterCount ? 'Công việc phù hợp' : 'Tất cả công việc'}
          </span>
          {list && <span className="rounded-full bg-[#e2e8f0] px-2 py-0.5 font-mono text-[11px] font-medium text-[#64748b] dark:bg-[#1e293b] dark:text-[#94a3b8]">
            {list.meta.total}
          </span>}
          {selectedIssueIds.length > 0 && (
            <span className="text-xs font-medium text-[#3f76ff]">
              Đã chọn {selectedIssueIds.length} thẻ
            </span>
          )}
        </div>
      </div>

      {taskRowsLoading && <p role="status" className="mb-3 text-xs text-slate-500">Đang tải danh sách công việc…</p>}
      {dueDateError && <p role="alert" className="mb-3 text-xs text-red-700 dark:text-red-300">{dueDateError} <button type="button" className="underline" onClick={clearFilters}>Xóa bộ lọc</button></p>}
      {taskRowsError && <p role="alert" className="mb-3 text-xs text-red-600 dark:text-red-400">
        {kanbanErrorMessage(taskRowsError, 'Bạn không có quyền xem công việc của dự án này.')}{' '}
        {[403, 404].includes(queryStatus) ? <Link className="underline" to="/projects/home">Về trang dự án</Link>
          : <button type="button" className="cursor-pointer font-medium underline" onClick={retryTaskRows}>Thử lại</button>}
      </p>}
      <div
        ref={listScrollRef}
        onScroll={handleListScroll}
        data-testid="virtualized-list-container"
        className="max-h-[calc(100vh-240px)] min-h-[460px] overflow-auto rounded-2xl border border-[#e2e8f0] bg-white shadow-2xs dark:border-[#1e293b] dark:bg-[#131b2e]"
      >
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[11px] font-semibold text-[#64748b] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-[#94a3b8]">
              {canBulkSelect && (
                <th className="w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả công việc trên trang"
                    disabled={!filteredIssues.length}
                    checked={filteredIssues.length > 0 && selectedIssueIds.length === filteredIssues.length}
                    onChange={toggleSelectAll}
                    className="h-3.5 w-3.5 rounded border-[#cbd5e1] text-[#3f76ff] focus:ring-[#3f76ff] cursor-pointer"
                  />
                </th>
              )}
              <th className="px-3 py-3.5">Mã</th>
              <th className="px-4 py-3.5">Tiêu đề công việc</th>
              <th className="px-4 py-3.5">Trạng thái</th>
              <th className="px-4 py-3.5">Ưu tiên</th>
              <th className="px-4 py-3.5">Người thực hiện</th>
              <th className="px-4 py-3.5">Ngày bắt đầu</th>
              <th className="px-4 py-3.5">Hạn chót</th>
              <th className="px-4 py-3.5">Checklist</th>
              {canDeleteTask && <th className="w-12 px-3 py-3.5 text-right"></th>}
            </tr>
          </thead>
          {virtualRows.length > 0 && (
            <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b] font-medium">
              {topPadding > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={totalColSpan} style={{ height: `${topPadding}px`, padding: 0, border: 0 }} />
                </tr>
              )}
              {visibleVirtualRows.map(({ item: row }) => {
                if (row.type === 'group') {
                  return (
                    <tr key={row.key}>
                      <th scope="rowgroup" colSpan={totalColSpan} className="bg-slate-100 px-4 py-2 text-xs font-semibold dark:bg-slate-800">
                        {groupTitle(row.section, listOrder.groupBy, names)} <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">{row.section.count}</span>
                      </th>
                    </tr>
                  );
                }
                const { issue } = row;
                const permissions = permissionsForTask(issue);
                const assigneeText = assigneeIds(issue).map((id) => names.get(id) || id).join(', ') || 'Chưa giao';
                const cachedChecklist = checklistProgressByTask?.get(issue.id);
                const checklist = cachedChecklist?.version === issue.version ? cachedChecklist : null;
                const checklistError = checklistErrors.get(issue.id);
                const isSelected = selectedIssueIds.includes(issue.id);
                const currentCol = columns.find((c) => c.id === issue.columnId);
                const canChangeStatus =
                  canUpdateTask && (issue.status !== 'DONE' || canReopenTask);

                return (
                  <tr
                    key={issue.id}
                    onClick={() => setActiveModalIssue(issue)}
                    className={`group cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#eff6ff]/70 dark:bg-[#1e293b]/70'
                        : 'hover:bg-[#f1f5f9]/70 dark:hover:bg-[#1e293b]/50'
                    }`}
                  >
                  {canBulkSelect && (
                    <td
                      className="w-10 px-4 py-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${issue.key}`}
                        checked={isSelected}
                        onChange={() => toggleSelectOne(issue.id)}
                        className="h-3.5 w-3.5 rounded border-[#cbd5e1] text-[#3f76ff] focus:ring-[#3f76ff] cursor-pointer"
                      />
                    </td>
                  )}

                  <td className="px-3 py-3 font-mono text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                    <button type="button" onClick={(event) => { event.stopPropagation(); setActiveModalIssue(issue); }} className="hover:underline">{issue.key}</button>
                  </td>

                  <td className="px-4 py-3">
                    <div className="font-medium text-[#0f172a] hover:text-[#3f76ff] dark:text-[#f8fafc] dark:hover:text-[#3f76ff] transition-colors">
                      <button type="button" onClick={(event) => { event.stopPropagation(); setActiveModalIssue(issue); }} className="mr-2 text-left hover:underline">{issue.title || 'Công việc chưa có tên'}</button>
                      <WorkTaskBadges badge={badges.get(issue.id)} />
                    </div>
                    {issue.labelItems?.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {issue.labelItems.map((label) => (
                          <span
                            key={label.id}
                            className="inline-flex items-center gap-1 rounded-md bg-[#f1f5f9] px-1.5 py-0.2 text-[10px] text-[#475569] dark:bg-[#1e293b] dark:text-[#94a3b8]"
                          >
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                            {label.unresolved ? 'Nhãn chưa xác định' : label.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>

                  <td
                    className="px-4 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <PlaneDropdown
                      value={issue.columnId}
                      disabled={!canChangeStatus || (role !== 'OWNER' && !permissions.edit)}
                      onChange={(newColId) => moveTask(issue.id, newColId)}
                      options={columnDropdownOptions}
                      searchPlaceholder="Tìm trạng thái..."
                      dropdownWidth="w-60"
                      customTrigger={(selectedItem, isOpen) => (
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-2 py-1 text-xs font-medium text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-white cursor-pointer transition-colors shadow-2xs">
                          {selectedItem?.icon || <PlaneStatusIcon stateGroup={issue.status} />}
                          <span title={selectedItem?.label}>{STATUS_GROUPS[issue.status]?.label || selectedItem?.label || currentCol?.title || issue.status || 'Chưa xếp cột'}</span>
                          <svg
                            className={`w-3.5 h-3.5 text-[#64748b] transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                      )}
                    />
                  </td>

                  <td
                    className="px-4 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <PlaneDropdown
                      value={issue.priority}
                      disabled={!canUpdateTask || !permissions.editPriority}
                      onChange={(newPriority) => updateIssue(issue.id, { priority: newPriority })}
                      options={priorityDropdownOptions}
                      searchPlaceholder="Tìm mức ưu tiên..."
                      dropdownWidth="w-56"
                      customTrigger={(selectedItem, isOpen) => (
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-2 py-1 text-xs font-medium text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-white cursor-pointer transition-colors shadow-2xs">
                          {selectedItem?.icon}
                          <span className="capitalize">{selectedItem?.label}</span>
                          <svg
                            className={`w-3.5 h-3.5 text-[#64748b] transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                      )}
                    />
                  </td>

                  <td
                    className="px-4 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {canUpdateTask && (permissions.assign || permissions.claim) ? (
                      <button
                        type="button"
                        className="cursor-pointer rounded-md border border-slate-200 px-2 py-1 text-xs hover:border-blue-400 dark:border-slate-700"
                        aria-label={`Phân công ${issue.key}`}
                        onClick={() => setActiveModalIssue({ ...issue, taskAction: 'assign' })}
                      >
                        {assigneeText}
                      </button>
                    ) : (
                      <span className="text-xs">{assigneeText}</span>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-[#64748b] dark:text-[#94a3b8]">
                    {listDate(issue.startDate, 'Chưa có ngày')}
                  </td>
                  <td className="px-4 py-3 text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                    {issue.dueDate ? (
                      <span className={`flex items-center gap-1 font-mono text-[11px] ${issue.status !== 'DONE' && daysUntilDue(issue.dueDate) < 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
                        <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                        </svg>
                        {listDate(issue.dueDate)}
                      </span>
                    ) : (
                      <span>Chưa có hạn</span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-[#64748b] dark:text-[#94a3b8]">
                    {checklist?.total > 0 ? (
                      <div className="flex items-center gap-2">
                        <progress aria-label={`Tiến độ checklist ${issue.key}`} value={checklist.percent} max={100} className="h-2 w-14 accent-blue-600" />
                        <span className="whitespace-nowrap text-[10px]">
                          {checklist.completed}/{checklist.total} · {checklist.percent}%
                        </span>
                      </div>
                    ) : checklist ? <span className="text-xs">Chưa có checklist</span> : checklistError ? (
                      <button type="button" className="text-xs text-blue-700 underline dark:text-blue-300"
                        title={kanbanErrorMessage(checklistError)} onClick={(event) => { event.stopPropagation(); retryChecklist(issue.id); }}>
                        Thử lại checklist
                      </button>
                    ) : <span className="whitespace-nowrap">Đang tải…</span>}
                  </td>

                  {canDeleteTask && (
                    <td
                      className="w-12 px-3 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={isManagingColumns || isPlacingTask}
                        onClick={() => requestTaskDeletion([issue], { onDeleted: removeSelection })}
                        title="Xóa công việc"
                        className="opacity-0 group-hover:opacity-100 p-1 text-[#94a3b8] hover:text-[#ef4444] transition-opacity cursor-pointer"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
              {bottomPadding > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={totalColSpan} style={{ height: `${bottomPadding}px`, padding: 0, border: 0 }} />
                </tr>
              )}
            </tbody>
          )}
          {list?.meta.total === 0 && !taskRowsLoading && <tbody>
              <tr>
                <td colSpan={10} className="space-y-2 py-16 text-center text-xs text-slate-600 dark:text-slate-400">
                  <p>{filterCount ? 'Không có công việc phù hợp' : 'Chưa có công việc nào'}</p>
                  {filterCount ? <button type="button" className="font-medium underline" onClick={clearFilters}>Xóa bộ lọc</button>
                    : canCreateTasks && <button type="button" className="font-medium underline" onClick={() => setIsCreateModalOpen(true)}>Tạo công việc</button>}
                </td>
              </tr>
          </tbody>}
        </table>
      </div>
      {list && list.meta.total > 0 && !taskRowsLoading && <div className="mt-3">
        <Pager meta={list.meta} page={listPage} onChange={setListPage} />
      </div>}

      {canBulkSelect && selectedIssueIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2.5 rounded-xl border border-[#e2e8f0] bg-white shadow-2xl dark:border-[#1e293b] dark:bg-[#131b2e] animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center gap-2 pr-3 border-r border-[#e2e8f0] dark:border-[#1e293b]">
            <span className="w-5 h-5 rounded-full bg-[#3f76ff] text-white flex items-center justify-center text-xs font-bold shrink-0">
              {selectedIssueIds.length}
            </span>
            <span className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] whitespace-nowrap">
              Đã chọn {selectedIssueIds.length} thẻ
            </span>
          </div>

          {canUpdateTask && (
            <PlaneDropdown
              labelPrefix="Trạng thái:"
              options={columnDropdownOptions}
              onChange={(newColId) => {
                bulkUpdateIssues(selectedIssueIds, { columnId: newColId });
              }}
              searchPlaceholder="Đổi trạng thái..."
              dropdownWidth="w-56"
              variant="ghost"
            />
          )}

          {canUpdateTask && role === 'OWNER' && (
            <PlaneDropdown
              labelPrefix="Ưu tiên:"
              options={priorityDropdownOptions}
              onChange={(newPrio) => {
                bulkUpdateIssues(selectedIssueIds, { priority: newPrio });
              }}
              searchPlaceholder="Đổi mức ưu tiên..."
              dropdownWidth="w-56"
              variant="ghost"
            />
          )}

          {canUpdateTask && role === 'OWNER' && (
            <PlaneDropdown
              labelPrefix="Người làm:"
              options={assigneeDropdownOptions}
              onChange={(newAssigneeId) => {
                bulkUpdateIssues(selectedIssueIds, { assigneeId: newAssigneeId });
              }}
              searchPlaceholder="Chuyển cho..."
              dropdownWidth="w-64"
              variant="ghost"
            />
          )}

          {canDeleteTask && (
            <button
              type="button"
              disabled={isManagingColumns || isPlacingTask}
              onClick={() =>
                requestTaskDeletion(
                  filteredIssues.filter(({ id }) => selectedIssueIds.includes(id)),
                  { onDeleted: removeSelection },
                )
              }
              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#ef4444] hover:bg-[#ef4444]/10 cursor-pointer transition-colors whitespace-nowrap"
            >
              Xóa {selectedIssueIds.length} thẻ
            </button>
          )}

          <button
            type="button"
            onClick={() => setSelectedIssueIds([])}
            className="p-1 rounded-md text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white cursor-pointer transition-colors"
            title="Bỏ chọn"
          >
            <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      )}
    </div>
    </ProjectPermissionGuard>
  );
}
