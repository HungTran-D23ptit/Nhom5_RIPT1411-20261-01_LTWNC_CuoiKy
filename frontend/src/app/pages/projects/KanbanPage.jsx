import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  AdjustmentsHorizontalIcon,
  ArrowPathIcon,
  ArrowUturnLeftIcon,
  ArrowUturnRightIcon,
  ChevronRightIcon,
  PlusIcon,
} from '@heroicons/react/20/solid';
import { toast } from 'sonner';
import { AddColumnForm } from 'src/features/kanban/components/AddColumnForm';
import { DeleteColumnDialog } from 'src/features/kanban/components/DeleteColumnDialog';
import { KanbanColumnHeader } from 'src/features/kanban/components/KanbanColumnHeader';
import { KanbanBoardSkeleton, KanbanStateView } from 'src/features/kanban/components/KanbanStateView';
import { ManageColumnsModal } from 'src/features/kanban/components/ManageColumnsModal';
import { MoveTaskDialog } from 'src/features/kanban/components/MoveTaskDialog';
import { control, moveColumnId } from 'src/features/kanban/components/columnControls';
import { errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { isDependencyBlocked } from 'src/features/kanban/taskPlacement';
import { useProject } from './context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import ProjectPermissionGuard from 'middleware/ProjectPermissionGuard';
import { PlaneIssueCardView } from './components/PlaneIssueCard';
import { PlaneStatusIcon } from './components/PlaneStatusIcon';
import { useWorkTaskBadges } from './components/work-task/useWorkTaskBadges';

function columnsOf(rows) {
  const byColumn = new Map();
  for (const issue of rows) {
    if (!byColumn.has(issue.columnId)) byColumn.set(issue.columnId, []);
    byColumn.get(issue.columnId).push(issue);
  }
  return byColumn;
}

const KanbanCardSlot = memo(function KanbanCardSlot({
  columnId,
  issue,
  badge,
  canWrite,
  isDraggable,
  canCheckMove,
  canMove,
  markBefore,
  markAfter,
  boardContext,
  onCardDragOver,
  onCardDrop,
  onDragStartCard,
  onDragEnd,
  onCheckMoveCard,
  onMoveCard,
}) {
  return (
    <div
      className="relative py-1"
      onDragOver={(event) => onCardDragOver(event, columnId, issue)}
      onDrop={(event) => onCardDrop(event, columnId, issue)}
    >
      {markBefore && <span aria-hidden="true" className="pointer-events-none absolute inset-x-1 top-0 h-0.5 rounded bg-blue-600" />}
      <PlaneIssueCardView
        issue={issue}
        badge={badge}
        canWrite={canWrite}
        isDraggable={isDraggable}
        canCheckMove={canCheckMove}
        canMove={canMove}
        onDragStartCard={onDragStartCard}
        onDragEnd={onDragEnd}
        onCheckMoveCard={onCheckMoveCard}
        onMoveCard={onMoveCard}
        boardContext={boardContext}
      />
      {markAfter && <span aria-hidden="true" className="pointer-events-none absolute inset-x-1 bottom-0 h-0.5 rounded bg-blue-600" />}
    </div>
  );
});

export default function KanbanPage() {
  const { activeProjectId } = useProject();
  return (
    <ProjectPermissionGuard permissions={[PROJECT_PERMISSION.TASK_READ]}>
      <KanbanBoard key={activeProjectId} />
    </ProjectPermissionGuard>
  );
}

function KanbanBoard() {
  const navigate = useNavigate();
  const {
    activeProjectId, boardStatus, boardError, boardRevision, taskDataRevision = boardRevision, columnMeta, isRefreshing, unmappedTaskCount,
    columns, issues, filteredIssues, moveTask, refreshBoard, loadMoreColumn, createColumn, renameColumn,
    reorderColumns, deleteColumnWithMove, isManagingColumns, isPlacingTask, canManageColumns, isReadOnly, canWriteTasks, canCreateTasks,
    canDeleteTasks, role, members, displayProperties, setActiveModalIssue, requestTaskDeletion, permissionsForTask, checklistProgressByTask,
    canPlaceTask, checkPlacementAccess, orderBy, setOrderBy,
    canUndo, canRedo, undoMove, redoMove, realtimeConnected,
    taskFilters, boardMatches, taskRowsLoading, taskRowsError, retryTaskRows,
    setActiveProjectId, setCreateDefaultColumnId, setIsCreateModalOpen,
    hasProjectPermission, isProjectClosed,
  } = useProject();
  const { filters, filterCount, dueDateError, clearFilters } = taskFilters;
  const hasFilters = filterCount > 0;
  const badges = useWorkTaskBadges(taskDataRevision && ![401, 403, 404].includes(errorStatus(boardError)) ? activeProjectId : '', taskDataRevision);
  const [collapsed, setCollapsed] = useState([]);
  const drag = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [dropTarget, setDropTarget] = useState(null);
  const [moveDialog, setMoveDialog] = useState(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [managing, setManaging] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [moreMatches, setMoreMatches] = useState(null);
  const checkedSnapshot = useRef(null);
  const controlsDisabled = isManagingColumns || isPlacingTask || isRefreshing || boardStatus !== 'success';
  const visibleCards = useMemo(() => columnsOf(filteredIssues), [filteredIssues]);
  const boardCards = useMemo(() => columnsOf(issues), [issues]);
  const loadNext = useRef(loadMoreColumn);
  loadNext.current = loadMoreColumn;

  const boardContext = useMemo(() => ({
    members,
    columns,
    setActiveModalIssue,
    moveTask,
    requestTaskDeletion,
    displayProperties,
    canWriteTasks,
    canDeleteTasks,
    role,
    permissionsForTask,
    checklistProgressByTask,
    hasProjectPermission,
    isProjectClosed,
  }), [
    members,
    columns,
    setActiveModalIssue,
    moveTask,
    requestTaskDeletion,
    displayProperties,
    canWriteTasks,
    canDeleteTasks,
    role,
    permissionsForTask,
    checklistProgressByTask,
    hasProjectPermission,
    isProjectClosed,
  ]);

  const checkPerm = (perm) =>
    typeof hasProjectPermission === 'function' ? hasProjectPermission(perm) : true;
  const canEditBoard =
    canManageColumns &&
    checkPerm(PROJECT_PERMISSION.KANBAN_MANAGE) &&
    !isProjectClosed;
  const canEditTasks =
    canWriteTasks &&
    checkPerm(PROJECT_PERMISSION.TASK_UPDATE) &&
    !isProjectClosed &&
    !controlsDisabled;
  const manual = orderBy === 'manual';
  const canAddTasks =
    canCreateTasks &&
    checkPerm(PROJECT_PERMISSION.TASK_CREATE) &&
    !isProjectClosed &&
    !controlsDisabled;

  const latestRef = useRef({});
  latestRef.current = {
    columns,
    issues,
    boardCards,
    columnMeta,
    hasFilters,
    boardMatches,
    badges,
    canEditTasks,
    manual,
    canPlaceTask,
    checkPlacementAccess,
    moveTask,
    controlsDisabled,
    canUndo,
    canRedo,
    undoMove,
    redoMove,
  };

  useEffect(() => {
    if (!boardMatches || controlsDisabled || Object.values(columnMeta).some(({ loadingMore }) => loadingMore)) return;
    const column = columns.find(({ id }) => {
      const count = boardMatches.counts.get(id) ?? 0;
      const requested = moreMatches?.filters === filters ? moreMatches.targets[id] : undefined;
      const shown = visibleCards.get(id)?.length ?? 0;
      const meta = columnMeta[id];
      return !collapsed.includes(id) && shown < Math.min(count, requested ?? 1) && meta?.nextCursor && !meta.error;
    });
    if (column) void loadNext.current(column.id);
  }, [boardMatches, collapsed, columnMeta, columns, controlsDisabled, filters, moreMatches, visibleCards]);

  const hasMissingCards = boardMatches && columns.some(({ id }) => (
    !columnMeta[id]?.nextCursor && !columnMeta[id]?.error && (boardMatches.counts.get(id) ?? 0) > (visibleCards.get(id)?.length ?? 0)
  ));
  useEffect(() => {
    if (!hasMissingCards || controlsDisabled || checkedSnapshot.current === filters) return;
    checkedSnapshot.current = filters;
    void refreshBoard();
  }, [controlsDisabled, filters, hasMissingCards, refreshBoard]);

  useEffect(() => {
    drag.current = null;
    setDragging(false);
    setDropTarget(null);
  }, [boardRevision, canWriteTasks, filters, orderBy]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = document.activeElement?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || document.activeElement?.isContentEditable) return;
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      const state = latestRef.current;
      if (state.controlsDisabled) return;
      if (key === 'z' && !event.shiftKey && state.canUndo && typeof state.undoMove === 'function') {
        event.preventDefault();
        void state.undoMove();
      } else if ((key === 'y' || (key === 'z' && event.shiftKey)) && state.canRedo && typeof state.redoMove === 'function') {
        event.preventDefault();
        void state.redoMove();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const endDrag = useCallback(() => {
    drag.current = null;
    setDragging(false);
    setDropTarget(null);
  }, []);

  const startDrag = useCallback((event, task) => {
    drag.current = { id: task.id, version: task.version, columnId: task.columnId };
    event.dataTransfer.setData('text/plain', task.id);
    event.dataTransfer.effectAllowed = 'move';
    setDragging(true);
  }, []);

  const openMoveDialog = useCallback((task) => {
    const dialog = { taskId: task.id };
    setMoveDialog(dialog);
    if (latestRef.current.canPlaceTask(task) === undefined) {
      void latestRef.current.checkPlacementAccess(task).catch((error) => {
        setMoveDialog((current) => current === dialog ? { ...dialog, error: kanbanErrorMessage(error) } : current);
      });
    }
  }, []);

  const handleCheckMoveCard = useCallback((task) => {
    if (!drag.current) void latestRef.current.checkPlacementAccess(task).catch(() => {});
  }, []);

  const resolveActiveDragTask = useCallback(() => {
    const source = drag.current;
    const state = latestRef.current;
    if (!source || !state.canEditTasks || !state.manual) return null;
    const task = state.issues.find(({ id }) => id === source.id);
    return task && task.version === source.version && task.columnId === source.columnId && state.canPlaceTask(task) ? task : null;
  }, []);

  const resolveCardAnchor = useCallback((event, columnId, issue, draggedTask) => {
    if (issue.id === draggedTask.id) return undefined;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) return issue.id;
    const state = latestRef.current;
    const allCards = state.boardCards.get(columnId) ?? [];
    const index = allCards.findIndex(({ id }) => id === issue.id);
    const next = allCards.slice(index + 1).find(({ id }) => id !== draggedTask.id);
    const meta = state.columnMeta[columnId];
    const canDropAtEnd = !meta?.nextCursor && (!state.hasFilters || state.boardMatches !== null);
    return next?.id ?? (canDropAtEnd ? null : undefined);
  }, []);

  const handleCardDragOver = useCallback((event, columnId, issue) => {
    const task = resolveActiveDragTask();
    if (!task) return;
    const state = latestRef.current;
    const column = state.columns.find((col) => col.id === columnId);
    if (!column) return;
    const beforeTaskId = resolveCardAnchor(event, columnId, issue, task);
    if (beforeTaskId === undefined) { setDropTarget(null); return; }
    const blocked = isDependencyBlocked(task, column, state.badges.get(task.id)?.blocked);
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = blocked ? 'none' : 'move';
    setDropTarget((prev) => prev?.columnId === column.id && prev.beforeTaskId === beforeTaskId && prev.blocked === blocked
      ? prev : { columnId: column.id, beforeTaskId, blocked });
  }, [resolveActiveDragTask, resolveCardAnchor]);

  const handleCardDrop = useCallback((event, columnId, issue) => {
    const task = resolveActiveDragTask();
    if (!task) return;
    const state = latestRef.current;
    const column = state.columns.find((col) => col.id === columnId);
    if (!column) return;
    event.preventDefault();
    event.stopPropagation();
    const beforeTaskId = resolveCardAnchor(event, columnId, issue, task);
    endDrag();
    const blocked = state.badges.get(task.id)?.blocked;
    if (beforeTaskId !== undefined && !isDependencyBlocked(task, column, blocked)) {
      void state.moveTask(task.id, column.id, { beforeTaskId, blocked });
    }
  }, [endDrag, resolveActiveDragTask, resolveCardAnchor]);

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
  const filterErrorStatus = errorStatus(taskRowsError);
  if ([401, 403, 404].includes(filterErrorStatus)) {
    return <KanbanStateView isError title="Không tải được công việc của dự án"
      message={kanbanErrorMessage(taskRowsError, 'Bạn không có quyền xem công việc của dự án này.')}
      actionLabel={filterErrorStatus === 401 ? 'Thử lại' : 'Về trang dự án'}
      onAction={filterErrorStatus === 401 ? retryTaskRows : goToProjects} />;
  }

  const showEmpty = !hasFilters && !unmappedTaskCount && columns.every((col) => !columnMeta[col.id]?.taskCount);
  const matchedUnmapped = hasFilters ? boardMatches?.unmapped ?? 0 : unmappedTaskCount;
  const columnToDelete = columns.find((col) => col.id === deletingId);

  const dropHandlers = (column, getAnchor) => ({
    onDragOver: (event) => {
      const task = resolveActiveDragTask();
      if (!task) return;
      const beforeTaskId = getAnchor(event, task);
      if (beforeTaskId === undefined) { setDropTarget(null); return; }
      const blocked = isDependencyBlocked(task, column, badges.get(task.id)?.blocked);
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = blocked ? 'none' : 'move';
      setDropTarget((prev) => prev?.columnId === column.id && prev.beforeTaskId === beforeTaskId && prev.blocked === blocked
        ? prev : { columnId: column.id, beforeTaskId, blocked });
    },
    onDrop: (event) => {
      const task = resolveActiveDragTask();
      if (!task) return;
      event.preventDefault();
      event.stopPropagation();
      const beforeTaskId = getAnchor(event, task);
      endDrag();
      const blocked = badges.get(task.id)?.blocked;
      if (beforeTaskId !== undefined && !isDependencyBlocked(task, column, blocked)) {
        void moveTask(task.id, column.id, { beforeTaskId, blocked });
      }
    },
  });

  const moveDialogTask = issues.find(({ id }) => id === moveDialog?.taskId);
  const toggleCollapse = (id) => setCollapsed((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
  const changeOrder = async (id, direction) => {
    try {
      await reorderColumns(moveColumnId(columns.map((col) => col.id), id, direction));
    } catch (err) {
      toast.error(kanbanErrorMessage(err));
    }
  };

  const openCreateModal = (columnId) => {
    setCreateDefaultColumnId(columnId || columns.find((col) => col.statusGroup === 'TODO')?.id || '');
    setIsCreateModalOpen(true);
  };

  return (
    <section aria-label="Bảng Kanban" onKeyDown={(event) => { if (event.key === 'Escape' && drag.current) endDrag(); }}
      className="flex h-full min-h-0 w-full flex-col bg-[#f8fafc] text-slate-900 dark:bg-[#0c111d] dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 lg:px-6">
        {isReadOnly && <p className="rounded-md bg-amber-100 px-2.5 py-1.5 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">Dự án đã đóng, chỉ được xem.</p>}
        {showEmpty && !boardError && (
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>Chưa có công việc nào.</span>
            {canAddTasks && <button type="button" className="cursor-pointer font-medium text-blue-600 hover:underline dark:text-blue-400"
              onClick={() => openCreateModal()}>Tạo công việc</button>}
          </div>
        )}
        {matchedUnmapped > 0 && (
          <p className="rounded-md bg-blue-50 px-2.5 py-1.5 text-xs text-blue-900 dark:bg-blue-950 dark:text-blue-200">
            Có {matchedUnmapped} công việc chưa được ánh xạ vào cột. <Link className="font-semibold underline" to="/projects/list" onClick={() => setActiveProjectId(activeProjectId)}>Xem danh sách</Link>
          </p>
        )}
        {hasFilters && taskRowsLoading && <p role="status" className="text-xs text-slate-500">Đang lọc công việc…</p>}
        {hasFilters && (dueDateError || taskRowsError) && <p role="alert" className="text-xs text-red-700 dark:text-red-300">
          {dueDateError || kanbanErrorMessage(taskRowsError)}{' '}
          <button type="button" className="underline" onClick={dueDateError ? clearFilters : retryTaskRows}>{dueDateError ? 'Xóa bộ lọc' : 'Thử lại'}</button>
        </p>}
        {hasFilters && boardMatches?.ids.size === 0 && <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
          Không có công việc phù hợp. <button type="button" className="font-semibold underline" onClick={clearFilters}>Xóa bộ lọc</button>
        </p>}
        {hasMissingCards && !isRefreshing && <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
          Danh sách thẻ vừa thay đổi. <button type="button" className="font-medium underline" onClick={() => { retryTaskRows(); void refreshBoard(); }}>Tải lại bảng</button>
        </p>}
        {boardError && (
          <p role="alert" className="rounded-md bg-red-50 px-2.5 py-1.5 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">
            {kanbanErrorMessage(boardError)} <button type="button" className="cursor-pointer font-semibold underline" onClick={refreshBoard}>Thử lại</button>
          </p>
        )}
        {isPlacingTask || isRefreshing ? <span role="status" className="text-xs text-slate-500 dark:text-slate-400">{isPlacingTask ? 'Đang cập nhật vị trí thẻ…' : 'Đang cập nhật…'}</span> : null}
        {canEditTasks && !manual && (
          <button type="button" onClick={() => setOrderBy('manual')} className={`${control} text-blue-700 dark:text-blue-300`}>
            Chọn thứ tự thủ công để kéo thẻ
          </button>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {realtimeConnected && (
            <span
              title="Đang đồng bộ thời gian thực qua WebSocket"
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Trực tuyến
            </span>
          )}
          {!isReadOnly && canWriteTasks && typeof undoMove === 'function' && (
            <>
              <button
                type="button"
                title="Hoàn tác di chuyển (Ctrl+Z)"
                aria-label="Hoàn tác di chuyển"
                disabled={!canUndo || controlsDisabled}
                onClick={() => { void undoMove(); }}
                className={`${control} border border-slate-200 bg-white disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-800 dark:bg-slate-900`}
              >
                <ArrowUturnLeftIcon className="size-4" /> Hoàn tác
              </button>
              <button
                type="button"
                title="Làm lại di chuyển (Ctrl+Y)"
                aria-label="Làm lại di chuyển"
                disabled={!canRedo || controlsDisabled}
                onClick={() => { void redoMove(); }}
                className={`${control} border border-slate-200 bg-white disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-800 dark:bg-slate-900`}
              >
                <ArrowUturnRightIcon className="size-4" /> Làm lại
              </button>
            </>
          )}
          {canEditBoard && (
            <button type="button" className={`${control} border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900`}
              disabled={controlsDisabled} onClick={() => setManaging(true)}>
              <AdjustmentsHorizontalIcon className="size-4" /> Quản lý cột
            </button>
          )}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-start gap-3.5 overflow-x-auto p-4 lg:px-6">
        {columns.map((col) => {
          const meta = columnMeta[col.id];
          const cards = visibleCards.get(col.id) ?? [];
          const allCards = boardCards.get(col.id) ?? [];
          const taskCount = meta?.taskCount ?? 0;
          const matchingCount = boardMatches?.counts.get(col.id);
          const count = hasFilters ? (boardMatches ? matchingCount ?? 0 : '…') : taskCount;
          const remaining = hasFilters ? (matchingCount ?? 0) - cards.length : taskCount - allCards.length;
          const canQuickAdd = canAddTasks && col.statusGroup === 'TODO';
          const canDropAtEnd = !meta?.nextCursor && (!hasFilters || boardMatches !== null);
          const highlighted = dropTarget?.columnId === col.id ? dropTarget : null;
          if (collapsed.includes(col.id)) {
            return (
              <button key={col.id} type="button" onClick={() => toggleCollapse(col.id)} aria-label={`Mở rộng cột ${col.title}`}
                className="flex max-h-full w-11 shrink-0 cursor-pointer flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white py-3 text-xs hover:border-blue-500 dark:border-slate-800 dark:bg-[#131b2e]">
                <ChevronRightIcon className="size-4 text-slate-500" />
                <PlaneStatusIcon stateGroup={col.statusGroup} />
                <span className="max-h-48 truncate font-semibold [writing-mode:vertical-rl]">{col.title}</span>
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1 text-[11px] font-semibold leading-none tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">{count}</span>
              </button>
            );
          }
          return (
            <section key={col.id} aria-label={col.title}
              onDragLeave={(event) => {
                if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
                  setDropTarget((prev) => prev?.columnId === col.id ? null : prev);
                }
              }}
              className={`relative flex max-h-full w-80 shrink-0 flex-col rounded-xl border bg-slate-100/70 p-3 dark:bg-[#131b2e]/50 ${highlighted?.blocked ? 'border-amber-500' : highlighted ? 'border-blue-500' : 'border-slate-200 dark:border-slate-800'}`}>
              <KanbanColumnHeader column={col} columns={columns} count={count} canManage={canEditBoard} disabled={controlsDisabled}
                canAddTask={canQuickAdd} onAddTask={() => openCreateModal(col.id)} onCollapse={() => toggleCollapse(col.id)}
                onRename={renameColumn} onMove={changeOrder} onDelete={() => setDeletingId(col.id)} />
              {highlighted?.blocked && <p role="status" className="pointer-events-none absolute inset-x-3 top-10 z-10 rounded bg-amber-100 px-2 py-1.5 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">Công việc còn tiền đề chưa hoàn thành.</p>}
              <div className="flex min-h-24 flex-col overflow-y-auto pr-0.5">
                {cards.map((issue) => {
                  const allowed = canEditTasks ? canPlaceTask(issue) : false;
                  const markBefore = Boolean(highlighted && !highlighted.blocked && highlighted.beforeTaskId === issue.id);
                  const index = allCards.findIndex(({ id }) => id === issue.id);
                  const nextCardId = allCards.slice(index + 1).find(({ id }) => id !== drag.current?.id)?.id;
                  const markAfter = Boolean(highlighted?.beforeTaskId && !highlighted.blocked &&
                    highlighted.beforeTaskId === nextCardId && !cards.some(({ id }) => id === highlighted.beforeTaskId));
                  return (
                    <KanbanCardSlot
                      key={issue.id}
                      columnId={col.id}
                      issue={issue}
                      badge={badges.get(issue.id)}
                      canWrite={canEditTasks}
                      isDraggable={Boolean(allowed && manual)}
                      canCheckMove={allowed === undefined}
                      canMove={allowed !== false}
                      markBefore={markBefore}
                      markAfter={markAfter}
                      boardContext={boardContext}
                      onCardDragOver={handleCardDragOver}
                      onCardDrop={handleCardDrop}
                      onDragStartCard={startDrag}
                      onDragEnd={endDrag}
                      onCheckMoveCard={handleCheckMoveCard}
                      onMoveCard={openMoveDialog}
                    />
                  );
                })}
                {!cards.length && (
                  <div {...(canDropAtEnd ? dropHandlers(col, () => null) : {})}
                    className={`rounded-lg border border-dashed px-3 py-7 text-center text-xs text-slate-500 dark:text-slate-400 ${highlighted && !highlighted.blocked ? 'border-blue-500 bg-blue-50 dark:bg-blue-950' : 'border-slate-300 dark:border-slate-700'}`}>
                    {dragging && canDropAtEnd ? 'Thả vào cột này' : hasFilters
                      ? (boardMatches ? (matchingCount ? 'Thẻ phù hợp chưa được tải' : 'Không có thẻ khớp trong cột') : 'Chờ kết quả lọc')
                      : 'Không có thẻ nào'}
                  </div>
                )}
                {dragging && canDropAtEnd && cards.length > 0 && <div {...dropHandlers(col, () => null)}
                  className={`min-h-8 rounded border border-dashed px-2 py-1.5 text-center text-xs ${highlighted && highlighted.beforeTaskId === null && !highlighted.blocked ? 'border-blue-500 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : 'border-slate-300 text-slate-500 dark:border-slate-700 dark:text-slate-400'}`}>Cuối cột</div>}
              </div>
              {meta?.error && <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">{kanbanErrorMessage(meta.error)}</p>}
              {meta?.nextCursor && (!hasFilters || remaining > 0) && (
                <button type="button" className={`${control} mt-2 w-full border border-slate-200 dark:border-slate-800`}
                  disabled={meta.loadingMore || controlsDisabled} onClick={() => {
                    if (hasFilters) setMoreMatches((previous) => ({ filters, targets: {
                      ...(previous?.filters === filters ? previous.targets : {}), [col.id]: cards.length + 1,
                    } }));
                    if (!hasFilters || meta.error) void loadMoreColumn(col.id);
                  }}>
                  {meta.loadingMore
                    ? <><ArrowPathIcon aria-hidden="true" className="size-4 animate-spin" /> Đang tải…</>
                    : `${hasFilters ? 'Tải thêm kết quả' : 'Tải thêm'} (còn ${Math.max(0, remaining)})`}
                </button>
              )}
              {canQuickAdd && (
                <button type="button" className={`${control} mt-1 w-full text-slate-600 dark:text-slate-300`} onClick={() => openCreateModal(col.id)}>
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
      {moveDialogTask && <MoveTaskDialog key={moveDialogTask.id} task={moveDialogTask} columns={columns} visibleCards={visibleCards} manual={manual}
        blocked={badges.get(moveDialogTask.id)?.blocked} allowed={canEditTasks ? canPlaceTask(moveDialogTask) : false} error={moveDialog.error}
        onClose={() => setMoveDialog(null)} onMove={(columnId, beforeTaskId) => {
          setMoveDialog(null);
          void moveTask(moveDialogTask.id, columnId, { beforeTaskId, blocked: badges.get(moveDialogTask.id)?.blocked });
        }} />}
      {managing && canEditBoard && <ManageColumnsModal columns={columns} disabled={controlsDisabled} onClose={() => setManaging(false)}
        onRename={renameColumn} onReorder={reorderColumns} onDelete={(column) => setDeletingId(column.id)} />}
      {columnToDelete && <DeleteColumnDialog key={columnToDelete.id} column={columnToDelete} columns={columns}
        taskCount={columnMeta[columnToDelete.id]?.taskCount ?? 0} disabled={controlsDisabled || !canEditBoard}
        onClose={() => setDeletingId(null)} onDelete={deleteColumnWithMove} />}
    </section>
  );
}
