import { useState } from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { ChevronLeftIcon, EllipsisHorizontalIcon, PlusIcon } from '@heroicons/react/20/solid';
import { PlaneStatusIcon } from 'app/pages/projects/components/PlaneStatusIcon';
import { STATUS_GROUPS } from '../constants';
import type { BoardColumn } from '../types';
import { ColumnNameEditor } from './ColumnNameEditor';
import { iconButton, keepGroupMessage } from './columnControls';

interface Props {
  column: BoardColumn;
  columns: BoardColumn[];
  count: string | number;
  canManage: boolean;
  disabled: boolean;
  canAddTask: boolean;
  onAddTask: () => void;
  onCollapse: () => void;
  onRename: (id: string, name: string) => Promise<unknown>;
  onMove: (id: string, direction: -1 | 1) => void;
  onDelete: (column: BoardColumn) => void;
}

const menuItem = 'block w-full cursor-pointer rounded px-2.5 py-1.5 text-left text-xs data-focus:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:data-focus:bg-slate-800';

export function KanbanColumnHeader({ column, columns, count, canManage, disabled, canAddTask, onAddTask, onCollapse, onRename, onMove, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const index = columns.findIndex(({ id }) => id === column.id);
  const canDelete = columns.some(({ id, statusGroup }) => id !== column.id && statusGroup === column.statusGroup);
  const group = STATUS_GROUPS[column.statusGroup];
  return (
    <header className="mb-3 flex items-start justify-between gap-1 px-0.5">
      <div className="min-w-0 flex-1">
        {editing && canManage ? (
          <ColumnNameEditor column={column} columns={columns} onRename={onRename} onClose={() => setEditing(false)} disabled={disabled} />
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-1.5">
              <PlaneStatusIcon columnId={column.id} stateGroup={column.statusGroup} />
              <h3 className="truncate text-[13px] font-semibold" title={column.title}>{column.title}</h3>
              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-slate-200/80 px-1.5 text-[11px] font-semibold leading-none tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">{count}</span>
            </div>
            <span className="ml-[22px] text-[10px] font-medium text-slate-500 dark:text-slate-400">{group.label}</span>
          </>
        )}
      </div>
      <div className="flex gap-0.5">
        {canAddTask && <button type="button" className={iconButton} aria-label={`Tạo thẻ trong ${column.title}`} onClick={onAddTask}><PlusIcon className="size-4" /></button>}
        {canManage && (
          <Menu>
            <MenuButton className={iconButton} aria-label={`Quản lý cột ${column.title}`} disabled={disabled}>
              <EllipsisHorizontalIcon className="size-4" />
            </MenuButton>
            <MenuItems anchor="bottom end" className="z-50 mt-1 w-48 rounded-lg border border-slate-200 bg-white p-1 text-slate-800 shadow-lg dark:border-slate-700 dark:bg-[#131b2e] dark:text-slate-100">
              <MenuItem><button type="button" className={menuItem} onClick={() => setEditing(true)}>Đổi tên</button></MenuItem>
              <MenuItem disabled={index === 0}><button type="button" className={menuItem} onClick={() => onMove(column.id, -1)}>Di chuyển sang trái</button></MenuItem>
              <MenuItem disabled={index === columns.length - 1}><button type="button" className={menuItem} onClick={() => onMove(column.id, 1)}>Di chuyển sang phải</button></MenuItem>
              <MenuItem disabled={!canDelete}>
                <button type="button" title={canDelete ? undefined : keepGroupMessage} className={`${menuItem} text-red-600 dark:text-red-400`} onClick={() => onDelete(column)}>Xóa cột</button>
              </MenuItem>
              {!canDelete && <p className="px-2.5 pb-1 text-[10px] text-slate-500 dark:text-slate-400">{keepGroupMessage}</p>}
            </MenuItems>
          </Menu>
        )}
        <button type="button" className={iconButton} aria-label={`Thu gọn cột ${column.title}`} onClick={onCollapse}><ChevronLeftIcon className="size-4" /></button>
      </div>
    </header>
  );
}
