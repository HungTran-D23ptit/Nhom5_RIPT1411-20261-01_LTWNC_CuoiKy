import { memo } from 'react';
import dayjs from 'dayjs';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { CalendarDaysIcon, EllipsisHorizontalIcon } from '@heroicons/react/20/solid';
import { daysUntilDue, STATUS_GROUPS } from 'src/features/kanban/constants';
import { CardWaitingBadges } from 'src/features/kanban/components/CardWaitingBadges';
import { isDependencyBlocked } from 'src/features/kanban/taskPlacement';
import { PlanePriorityIcon } from './PlanePriorityIcon';
import { PlaneStatusIcon } from './PlaneStatusIcon';
import { PlaneDropdown } from './PlaneDropdown';
import PlaneAvatar from './PlaneAvatar';
import { useProject } from '../context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';

export const PlaneIssueCardView = memo(function PlaneIssueCardView({
  issue,
  badge,
  canWrite,
  isDraggable,
  canCheckMove,
  canMove,
  onDragStart,
  onDragStartCard,
  onDragEnd,
  onMove,
  onMoveCard,
  onCheckMove,
  onCheckMoveCard,
  boardContext,
}) {
  const {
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
  } = boardContext;
  const permissions = permissionsForTask?.(issue);
  const checkPerm = (perm) =>
    typeof hasProjectPermission === 'function' ? hasProjectPermission(perm) : true;
  const canUpdatePerm = checkPerm(PROJECT_PERMISSION.TASK_UPDATE) && !isProjectClosed;
  const canDeletePerm = checkPerm(PROJECT_PERMISSION.TASK_DELETE) && !isProjectClosed;
  const canReopenPerm = checkPerm(PROJECT_PERMISSION.TASK_REOPEN) && !isProjectClosed;
  const writable =
    (canWrite ?? canWriteTasks) &&
    canUpdatePerm &&
    (role === 'OWNER' || Boolean(permissions?.edit));
  const canChangeStatus = writable && (issue.status !== 'DONE' || canReopenPerm);
  const currentColumn = columns.find((col) => col.id === issue.columnId);
  const stateGroup = currentColumn?.statusGroup || issue.status;
  const stateTitle = currentColumn?.title || STATUS_GROUPS[stateGroup]?.label || 'Chưa xếp cột';
  const assignees = (issue.assigneeIds ?? [issue.assigneeId]).filter(Boolean).map((id) =>
    members.find((member) => member.id === id) || { id, name: id },
  );
  const labelItems = issue.labelItems ?? (issue.labels ?? []).map((name) => ({ id: name, name, color: '#3f76ff' }));
  const date = issue.dueDate && dayjs(issue.dueDate);
  const deadline = issue.status !== 'DONE' && date ? daysUntilDue(issue.dueDate) : Infinity;
  const dateStyle = deadline < 0
    ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
    : deadline <= 2
      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
      : 'text-slate-500 dark:text-slate-400';
  const checklist = checklistProgressByTask?.get(issue.id);
  const openIssue = () => setActiveModalIssue(issue);
  const draggableEnabled = Boolean(onDragStart || (isDraggable && onDragStartCard)) && canUpdatePerm;
  const handleDragStart = onDragStart ?? (isDraggable && onDragStartCard ? (event) => onDragStartCard(event, issue) : undefined);
  const handleCheckMove = onCheckMove ?? (canCheckMove && onCheckMoveCard ? () => onCheckMoveCard(issue) : undefined);
  const handleMove = onMove ?? (canMove && onMoveCard ? () => onMoveCard(issue) : undefined);

  const stateBadge = (
    <span title={stateTitle} className="inline-flex min-w-0 items-center gap-1 rounded px-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
      <PlaneStatusIcon stateGroup={stateGroup} className="size-3.5" />
      <span className="max-w-[78px] truncate">{stateTitle}</span>
    </span>
  );
  const assigneeBadge = assignees.length
    ? <div className="flex -space-x-1" aria-label={`Người làm: ${assignees.map(({ name }) => name).join(', ')}`}>
        {assignees.slice(0, 3).map((person) => <PlaneAvatar key={person.id} user={person} size="size-5" />)}
        {assignees.length > 3 && <span title={assignees.slice(3).map(({ name }) => name).join(', ')} className="grid size-5 place-items-center rounded-full bg-slate-100 text-[9px] text-slate-700 ring-1 ring-white dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">+{assignees.length - 3}</span>}
      </div>
    : <span title="Chưa gán người làm" className="grid size-5 place-items-center rounded-full border border-dashed border-slate-300 text-[10px] text-slate-500 dark:border-slate-700">–</span>;

  return (
    <article
      draggable={draggableEnabled}
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      onPointerEnter={handleCheckMove}
      onClick={openIssue}
      className={`group relative ${draggableEnabled ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} rounded-xl border border-slate-200 bg-white p-3 shadow-2xs transition-shadow hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-[#131b2e] dark:hover:border-slate-700`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {displayProperties?.priority !== false && <PlanePriorityIcon priority={issue.priority} />}
          {displayProperties?.key !== false && <span className="truncate font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">{issue.key}</span>}
        </div>
        <div className="flex shrink-0 items-center gap-1" onClick={(event) => event.stopPropagation()}>
          <CardWaitingBadges status={issue.status} badge={badge} memberName={(id) => members.find((member) => member.id === id)?.name || id} />
          <Menu>
            <MenuButton onFocus={handleCheckMove} aria-label={`Thao tác cho ${issue.key}`} className="grid size-6 cursor-pointer place-items-center rounded text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-500 dark:text-slate-400 dark:hover:bg-slate-800">
              <EllipsisHorizontalIcon className="size-4" />
            </MenuButton>
            <MenuItems anchor="bottom end" className="z-50 mt-1 w-32 rounded-lg border border-slate-200 bg-white p-1 text-xs shadow-lg dark:border-slate-700 dark:bg-[#131b2e] dark:text-slate-100">
              <MenuItem><button type="button" onClick={openIssue} className="w-full cursor-pointer rounded px-2 py-1.5 text-left data-focus:bg-slate-100 dark:data-focus:bg-slate-800">Xem chi tiết</button></MenuItem>
              {handleMove && canChangeStatus && <MenuItem><button type="button" onClick={handleMove} className="w-full cursor-pointer rounded px-2 py-1.5 text-left data-focus:bg-slate-100 dark:data-focus:bg-slate-800">Di chuyển thẻ</button></MenuItem>}
              {writable && canDeleteTasks && canDeletePerm && <MenuItem><button type="button" onClick={() => requestTaskDeletion([issue])} className="w-full cursor-pointer rounded px-2 py-1.5 text-left text-red-600 data-focus:bg-red-50 dark:text-red-400">Xóa công việc</button></MenuItem>}
            </MenuItems>
          </Menu>
        </div>
      </div>
      <h4 className="mt-1.5 text-[13px] leading-snug font-medium text-slate-900 dark:text-slate-100">
        <button type="button" className="line-clamp-2 cursor-pointer text-left" onClick={(event) => { event.stopPropagation(); openIssue(); }}>{issue.title}</button>
      </h4>
      {displayProperties?.labels !== false && labelItems.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1">
          {labelItems.slice(0, 3).map((label) => (
            <span key={label.id} title={label.unresolved ? 'Nhãn chưa xác định' : label.name} className="inline-flex max-w-full items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: label.color }} />
              <span className="truncate">{label.unresolved ? 'Nhãn chưa xác định' : label.name}</span>
            </span>
          ))}
          {labelItems.length > 3 && <span title={labelItems.slice(3).map((label) => label.unresolved ? 'Nhãn chưa xác định' : label.name).join(', ')} className="text-[10px] text-slate-500 dark:text-slate-400">+{labelItems.length - 3}</span>}
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-1.5" onClick={(event) => event.stopPropagation()}>
          {displayProperties?.state !== false && (canChangeStatus ? (
            <PlaneDropdown value={issue.columnId} onChange={(id) => { if (id !== issue.columnId) void moveTask(issue.id, id, { blocked: badge?.blocked }); }}
              options={columns.map((col) => ({
                value: col.id, label: col.title, icon: <PlaneStatusIcon stateGroup={col.statusGroup} />,
                disabled: isDependencyBlocked(issue, col, badge?.blocked),
              }))}
              searchPlaceholder="Trạng thái..." dropdownWidth="w-56" customTrigger={() => stateBadge} />
          ) : stateBadge)}
          {displayProperties?.subtasks !== false && checklist?.version === issue.version && checklist?.total > 0 && (
            <span title="Tiến độ checklist" className="text-[10px] text-slate-500 dark:text-slate-400">{checklist.completed}/{checklist.total} · {checklist.percent}%</span>
          )}
          {issue.comments?.length > 0 && <span title={`${issue.comments.length} bình luận`} className="text-[10px] text-slate-500 dark:text-slate-400">{issue.comments.length} bình luận</span>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {displayProperties?.dueDate !== false && date && date.isValid() && (
            <time dateTime={issue.dueDate} title={`${deadline < 0 ? 'Quá hạn' : deadline <= 2 ? 'Sắp đến hạn' : 'Hạn chót'} · ${date.format('DD/MM/YYYY')}`}
              className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-medium tabular-nums ${dateStyle}`}>
              <CalendarDaysIcon className="size-3" />{date.format('DD/MM')}
            </time>
          )}
          {displayProperties?.assignee !== false && ((permissions?.assign || permissions?.claim) ? (
            <button type="button" className="cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-blue-500"
              aria-label={`Phân công ${issue.key}`} onClick={(event) => { event.stopPropagation(); setActiveModalIssue({ ...issue, taskAction: 'assign' }); }}>
              {assigneeBadge}
            </button>
          ) : assigneeBadge)}
        </div>
      </div>
    </article>
  );
});

export const PlaneIssueCard = memo(function PlaneIssueCard(props) {
  const boardContext = useProject();
  return <PlaneIssueCardView {...props} boardContext={boardContext} />;
});
