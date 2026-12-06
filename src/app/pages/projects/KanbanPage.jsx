import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AdjustmentsHorizontalIcon, ArrowPathIcon, ChevronRightIcon, PlusIcon } from '@heroicons/react/20/solid';
import { toast } from 'sonner';
import { AddColumnForm } from 'src/features/kanban/components/AddColumnForm';
import { DeleteColumnDialog } from 'src/features/kanban/components/DeleteColumnDialog';
import { KanbanColumnHeader } from 'src/features/kanban/components/KanbanColumnHeader';
import { KanbanBoardSkeleton, KanbanStateView } from 'src/features/kanban/components/KanbanStateView';
import { ManageColumnsModal } from 'src/features/kanban/components/ManageColumnsModal';
import { control, moveColumnId } from 'src/features/kanban/components/columnControls';
import { errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { taskCalendarDay } from 'src/features/kanban/constants';
import { useProject } from './context/ProjectContext';
import { PlaneIssueCard } from './components/PlaneIssueCard';
import { PlaneStatusIcon } from './components/PlaneStatusIcon';
import { useWorkTaskBadges } from './components/work-task/useWorkTaskBadges';

export default function KanbanPage() {
  const { activeProjectId } = useProject();
  return <KanbanBoard key={activeProjectId} />;
}

function KanbanBoard() {
  const navigate = useNavigate();
  const {
    activeProjectId, boardStatus, boardError, boardRevision, columnMeta, isRefreshing, unmappedTaskCount,
    columns, issues, filteredIssues, moveTask, refreshBoard, loadMoreColumn, createColumn, renameColumn,
    reorderColumns, deleteColumnWithMove, isManagingColumns, canManageColumns, isReadOnly, canWriteTasks, canCreateTasks,
    activeFilters, searchQuery, selectedAssignee, selectedPriority, selectedLabel, clearAllFilters,
    setCreateDefaultColumnId, setIsCreateModalOpen, createIssue,
  } = useProject();
  const badges = useWorkTaskBadges(boardRevision && ![401, 403, 404].includes(errorStatus(boardError)) ? activeProjectId : '', boardRevision);
  const [collapsed, setCollapsed] = useState([]);
  const [dropColumn, setDropColumn] = useState(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [managing, setManaging] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [quickColumnId, setQuickColumnId] = useState(null);

  const goToProjects = () => navigate('/projects/home');
  if (!activeProjectId) {
    return <KanbanStateView title="Chưa có dự án nào được chọn" message="Chọn hoặc tạo dự án để bắt đầu sử dụng bảng Kanban." actionLabel="Đi tới trang dự án" onAction={goToProjects} />;
  }
  if (boardStatus === 'idle' || boardStatus === 'loading') return <KanbanBoardSkeleton />;
  if (boardStatus === 'error' && columns.length === 0) {
    const forbidden = errorStatus(boardError) === 403;
    return <KanbanStateView isError title={forbidden ? 'Bạn không có quyền xem bảng của dự án này' : 'Không tải được bảng Kanban'}
      message={forbidden ? 'Chọn một dự án mà bạn là thành viên.' : kanbanErrorMessage(boardError)}
      actionLabel={forbidden ? 'Về trang dự án' : 'Thử lại'} onAction={forbidden ? goToProjects : refreshBoard} />;
  }

  const hasFilters = Boolean(searchQuery || selectedAssignee !== 'all' || selectedPriority !== 'all' ||
    selectedLabel !== 'all' || Object.values(activeFilters).some((values) => values.length));
  const canEditBoard = canManageColumns;
  const canEditTasks = canWriteTasks && boardStatus === 'success' && !isManagingColumns;
  const controlsDisabled = isManagingColumns || isRefreshing || boardStatus !== 'success';
  const canAddTasks = canCreateTasks && !controlsDisabled;
  const showEmpty = !unmappedTaskCount && columns.every((col) => !columnMeta[col.id]?.taskCount);
  const columnToDelete = columns.find((col) => col.id === deletingId);
  const loadedCounts = new Map();
  const visibleCards = new Map();
  for (const issue of issues) loadedCounts.set(issue.columnId, (loadedCounts.get(issue.columnId) ?? 0) + 1);
  for (const issue of filteredIssues) {
    if (!visibleCards.has(issue.columnId)) visibleCards.set(issue.columnId, []);
    visibleCards.get(issue.columnId).push(issue);
  }

  const toggleCollapse = (id) => setCollapsed((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
  const changeOrder = async (id, direction) => {
    try {
      await reorderColumns(moveColumnId(columns.map((col) => col.id), id, direction));
    } catch (err) {
      toast.error(kanbanErrorMessage(err));
    }
  };

  return (
    <section aria-label="Bảng Kanban" className="flex h-full min-h-0 w-full flex-col bg-[#f8fafc] text-slate-900 dark:bg-[#0c111d] dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 lg:px-6">
        {isReadOnly && <p className="rounded-md bg-amber-100 px-2.5 py-1.5 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">Dự án đã đóng, chỉ được xem.</p>}
        {showEmpty && !boardError && (
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>Chưa có công việc nào.</span>
            {canAddTasks && <button type="button" className="cursor-pointer font-medium text-blue-600 hover:underline dark:text-blue-400"
              onClick={() => { setCreateDefaultColumnId(columns.find((col) => col.statusGroup === 'TODO')?.id || ''); setIsCreateModalOpen(true); }}>Tạo công việc</button>}
          </div>
        )}
        {unmappedTaskCount > 0 && (
          <p className="rounded-md bg-blue-50 px-2.5 py-1.5 text-xs text-blue-900 dark:bg-blue-950 dark:text-blue-200">
            Có {unmappedTaskCount} công việc chưa được ánh xạ vào cột. <Link className="font-semibold underline" to="/projects/list">Xem danh sách</Link>
          </p>
        )}
        {boardError && (
          <p role="alert" className="rounded-md bg-red-50 px-2.5 py-1.5 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">
            {kanbanErrorMessage(boardError)} <button type="button" className="cursor-pointer font-semibold underline" onClick={refreshBoard}>Thử lại</button>
          </p>
        )}
        {isRefreshing && <span role="status" className="text-xs text-slate-500 dark:text-slate-400">Đang cập nhật…</span>}
        {canEditBoard && (
          <button type="button" className={`${control} ml-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900`}
            disabled={controlsDisabled} onClick={() => setManaging(true)}>
            <AdjustmentsHorizontalIcon className="size-4" /> Quản lý cột
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 items-start gap-3.5 overflow-x-auto p-4 lg:px-6">
        {columns.map((col) => {
          const meta = columnMeta[col.id];
          const cards = visibleCards.get(col.id) ?? [];
          const taskCount = meta?.taskCount ?? 0;
          const count = hasFilters ? `${cards.length}/${taskCount}` : taskCount;
          const canQuickAdd = canAddTasks && col.statusGroup === 'TODO';
          if (collapsed.includes(col.id)) {
            return (
              <button key={col.id} type="button" onClick={() => toggleCollapse(col.id)} aria-label={`Mở rộng cột ${col.title}`}
                className="flex max-h-full w-11 shrink-0 cursor-pointer flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white py-3 text-xs hover:border-blue-500 dark:border-slate-800 dark:bg-[#131b2e]">
                <ChevronRightIcon className="size-4 text-slate-500" />
                <PlaneStatusIcon stateGroup={col.statusGroup} />
                <span className="max-h-48 truncate font-semibold [writing-mode:vertical-rl]">{col.title}</span>
                <span className="rounded-md bg-slate-100 px-1 font-mono text-[10px] dark:bg-slate-800">{count}</span>
              </button>
            );
          }
          return (
            <section key={col.id} aria-label={col.title}
              onDragOver={canEditTasks ? (event) => {
                if (!event.dataTransfer.types.includes('text/plain')) return;
                event.preventDefault();
                setDropColumn(col.id);
              } : undefined}
              onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDropColumn(null); }}
              onDrop={canEditTasks ? (event) => {
                event.preventDefault();
                const id = event.dataTransfer.getData('text/plain');
                setDropColumn(null);
                if (id) void moveTask(id, col.id);
              } : undefined}
              className={`flex max-h-full w-80 shrink-0 flex-col rounded-xl border bg-slate-100/70 p-3 dark:bg-[#131b2e]/50 ${dropColumn === col.id ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200 dark:border-slate-800'}`}>
              <KanbanColumnHeader column={col} columns={columns} count={count} canManage={canEditBoard} disabled={controlsDisabled}
                canAddTask={canQuickAdd} onAddTask={() => setQuickColumnId(col.id)} onCollapse={() => toggleCollapse(col.id)}
                onRename={renameColumn} onMove={changeOrder} onDelete={() => setDeletingId(col.id)} />
              <div className="flex min-h-24 flex-col gap-2 overflow-y-auto pr-0.5" onDragEnd={() => setDropColumn(null)}>
                {canQuickAdd && quickColumnId === col.id && <QuickTaskForm onCreate={(data) => createIssue({ ...data, columnId: col.id })} onClose={() => setQuickColumnId(null)} />}
                {cards.map((issue) => <PlaneIssueCard key={issue.id} issue={issue} badge={badges.get(issue.id)} canWrite={canEditTasks} />)}
                {!cards.length && (!canQuickAdd || quickColumnId !== col.id) && (
                  <div className="rounded-lg border border-dashed border-slate-300 px-3 py-7 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    {hasFilters && taskCount ? (
                      <>
                        <p>Không có thẻ đã tải khớp bộ lọc.</p>
                        <button type="button" onClick={clearAllFilters} className="mt-1 cursor-pointer font-medium text-blue-600 hover:underline dark:text-blue-400">Xóa bộ lọc</button>
                      </>
                    ) : 'Không có thẻ nào'}
                  </div>
                )}
              </div>
              {meta?.error && <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">{kanbanErrorMessage(meta.error)}</p>}
              {meta?.nextCursor && (
                <button type="button" className={`${control} mt-2 w-full border border-slate-200 dark:border-slate-800`}
                  disabled={meta.loadingMore || controlsDisabled} onClick={() => loadMoreColumn(col.id)}>
                  {meta.loadingMore
                    ? <><ArrowPathIcon aria-hidden="true" className="size-4 animate-spin" /> Đang tải…</>
                    : `Tải thêm (còn ${Math.max(0, taskCount - (loadedCounts.get(col.id) ?? 0))})`}
                </button>
              )}
              {canQuickAdd && quickColumnId !== col.id && (
                <button type="button" className={`${control} mt-1 w-full text-slate-600 dark:text-slate-300`} onClick={() => setQuickColumnId(col.id)}>
                  <PlusIcon className="size-4" /> Tạo thẻ mới
                </button>
              )}
            </section>
          );
        })}
        {canEditBoard && (
          <div className="w-72 shrink-0">
            {addingColumn
              ? <AddColumnForm columns={columns} disabled={controlsDisabled} onAdd={createColumn} onClose={() => setAddingColumn(false)} />
              : <button type="button" onClick={() => setAddingColumn(true)} disabled={controlsDisabled}
                  className={`${control} w-full border border-dashed border-slate-300 py-2.5 text-slate-600 dark:border-slate-700 dark:text-slate-300`}>
                  <PlusIcon className="size-4" /> Thêm cột
                </button>}
          </div>
        )}
      </div>
      {managing && canManageColumns && <ManageColumnsModal columns={columns} disabled={controlsDisabled} onClose={() => setManaging(false)}
        onRename={renameColumn} onReorder={reorderColumns} onDelete={(column) => setDeletingId(column.id)} />}
      {columnToDelete && <DeleteColumnDialog key={columnToDelete.id} column={columnToDelete} columns={columns}
        taskCount={columnMeta[columnToDelete.id]?.taskCount ?? 0} disabled={controlsDisabled || !canManageColumns}
        onClose={() => setDeletingId(null)} onDelete={deleteColumnWithMove} />}
    </section>
  );
}

function QuickTaskForm({ onCreate, onClose }) {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (!title.trim() || !dueDate || saving) return;
    setSaving(true);
    if (await onCreate({ title: title.trim(), dueDate })) onClose();
    else setSaving(false);
  };
  return (
    <form onSubmit={submit} className="rounded-lg border border-blue-400 bg-white p-2.5 dark:bg-[#131b2e]">
      <input aria-label="Tiêu đề thẻ mới" autoFocus value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Escape' && !saving) onClose(); }}
        className="w-full rounded-sm text-sm outline-hidden" placeholder="Tiêu đề thẻ mới" readOnly={saving} />
      <label className="mt-2 block text-xs text-slate-600 dark:text-slate-300">
        Hạn chót
        <input type="date" required min={taskCalendarDay()} value={dueDate} onChange={(event) => setDueDate(event.target.value)} disabled={saving}
          className="mt-1 block w-full rounded-md border border-slate-200 px-2 py-1 text-xs dark:border-slate-700" />
      </label>
      <div className="mt-2 flex justify-end gap-1">
        <button type="button" className={control} onClick={onClose} disabled={saving}>Hủy</button>
        <button type="submit" className={`${control} text-blue-600 dark:text-blue-400`} disabled={saving || !title.trim() || !dueDate}>{saving ? 'Đang tạo…' : 'Tạo thẻ'}</button>
      </div>
    </form>
  );
}
