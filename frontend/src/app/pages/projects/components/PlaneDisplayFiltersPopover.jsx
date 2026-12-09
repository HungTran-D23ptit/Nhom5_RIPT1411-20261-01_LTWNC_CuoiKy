import { useEffect, useId, useRef, useState } from 'react';
import { AdjustmentsHorizontalIcon, FunnelIcon } from '@heroicons/react/20/solid';
import { STATUS_GROUPS } from 'src/features/kanban/constants';
import { TASK_LIST_FIELDS } from 'src/features/kanban/taskList';
import { priorities } from 'src/features/work-task/taskFields';
import { useProject } from '../context/ProjectContext';
import { PlaneDropdown } from './PlaneDropdown';
import { PlaneDatePicker } from './PlaneDatePicker';
import { PlaneStatusIcon } from './PlaneStatusIcon';
import { PlanePriorityIcon } from './PlanePriorityIcon';
import PlaneAvatar from './PlaneAvatar';

const controlClass = 'w-full rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs text-[#0f172a] focus:border-[#3f76ff] focus:outline-hidden dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc]';
const buttonClass = 'inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold hover:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-900';

const LIST_FIELD_OPTIONS = TASK_LIST_FIELDS.map(([value, label]) => ({ value, label }));
const LIST_GROUP_OPTIONS = [{ value: 'none', label: 'Không nhóm' }, ...LIST_FIELD_OPTIONS];
const SORT_DIR_OPTIONS = [
  { value: 'asc', label: 'Tăng dần' },
  { value: 'desc', label: 'Giảm dần' },
];
const KANBAN_ORDER_OPTIONS = [
  { value: 'manual', label: 'Thứ tự thủ công' },
  { value: 'priority', label: 'Độ ưu tiên' },
  { value: 'dueDate', label: 'Hạn chót' },
  { value: 'created', label: 'Ngày tạo' },
];

function ToolbarPopover({ label, icon: Icon, count, allowOverflow = false, children }) {
  const id = useId();
  const anchor = useRef(null);
  const trigger = useRef(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => { if (!anchor.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  return <div ref={anchor} className="relative shrink-0" onKeyDown={(event) => {
    if (open && event.key === 'Escape') { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
  }}>
    <button ref={trigger} type="button" aria-label={label} aria-expanded={open} aria-controls={open ? id : undefined}
      className={`${buttonClass} ${open || count ? 'text-blue-700 ring-1 ring-blue-500 dark:text-blue-300' : ''}`}
      onClick={() => setOpen(!open)}>
      <Icon className="size-4" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
      {Boolean(count) && <span aria-label={`${count} điều kiện đang áp dụng`} className="rounded-full bg-blue-600 px-1.5 text-[10px] text-white">{count}</span>}
    </button>
    {open && <section id={id} aria-label={label}
      className={`fixed inset-x-3 top-14 z-50 max-h-[75vh] space-y-3 ${allowOverflow ? 'overflow-visible' : 'overflow-auto'} rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 dark:border-slate-700 dark:bg-slate-900`}>
      {children}
    </section>}
  </div>;
}

export function PlaneDisplayPopover({ isList, isKanban }) {
  const { taskFilters, orderBy, setOrderBy, displayProperties, setDisplayProperties } = useProject();
  const { listOrder, setListOrder, filterCount } = taskFilters;
  const sortById = useId();
  const sortDirId = useId();
  const groupById = useId();
  const orderById = useId();
  const change = (key) => (value) => {
    setListOrder((previous) => ({ ...previous, [key]: value }));
  };
  const properties = [
    ['key', 'Mã công việc'], ['priority', 'Độ ưu tiên'], ['assignee', 'Người thực hiện'],
    ['dueDate', 'Hạn chót'], ['subtasks', 'Tiến độ checklist'], ['labels', 'Nhãn'],
  ];

  return <ToolbarPopover label={isList ? 'Sắp xếp và nhóm' : 'Hiển thị'} icon={AdjustmentsHorizontalIcon} allowOverflow>
    {isList ? <>
      <div className="grid gap-1">
        <label htmlFor={sortById} className="font-medium">Sắp xếp theo</label>
        <PlaneDropdown
          id={sortById}
          value={listOrder.sortBy}
          onChange={change('sortBy')}
          variant="select"
          showSearch={false}
          dropdownWidth="w-full"
          triggerClassName="h-8 py-1 rounded-lg"
          options={LIST_FIELD_OPTIONS}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor={sortDirId} className="font-medium">Chiều sắp xếp</label>
        <PlaneDropdown
          id={sortDirId}
          value={listOrder.sortDir}
          onChange={change('sortDir')}
          variant="select"
          showSearch={false}
          dropdownWidth="w-full"
          triggerClassName="h-8 py-1 rounded-lg"
          options={SORT_DIR_OPTIONS}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor={groupById} className="font-medium">Nhóm theo</label>
        <PlaneDropdown
          id={groupById}
          value={listOrder.groupBy}
          onChange={change('groupBy')}
          variant="select"
          showSearch={false}
          dropdownWidth="w-full"
          triggerClassName="h-8 py-1 rounded-lg"
          options={LIST_GROUP_OPTIONS}
        />
      </div>
    </> : <>
      {!(isKanban && filterCount) && <div className="grid gap-1">
        <label htmlFor={orderById} className="font-medium">Thứ tự thẻ</label>
        <PlaneDropdown
          id={orderById}
          value={orderBy}
          onChange={setOrderBy}
          variant="select"
          showSearch={false}
          dropdownWidth="w-full"
          triggerClassName="h-8 py-1 rounded-lg"
          options={KANBAN_ORDER_OPTIONS}
        />
      </div>}
      <fieldset className="space-y-1">
        <legend className="mb-1 font-semibold">Thuộc tính hiển thị trên thẻ</legend>
        {properties.map(([key, label]) => <label key={key} className="flex gap-2">
          <input type="checkbox" checked={displayProperties[key]} onChange={(event) => {
            const checked = event.target.checked;
            setDisplayProperties((previous) => ({ ...previous, [key]: checked }));
          }} />
          {label}
        </label>)}
      </fieldset>
    </>}
  </ToolbarPopover>;
}

export function PlaneFiltersPopover({ timelineFilters } = {}) {
  const { taskFilters, members, membersStatus, refreshProjectMetadata, labels, labelsStatus, refreshLabels } = useProject();
  const { filters, setFilters, clearFilters, filterCount, dueDateError } = timelineFilters ?? taskFilters;
  const dateErrorId = useId();
  const dueFromId = useId();
  const dueToId = useId();
  const setValue = (key) => (event) => {
    const value = event.target.value;
    setFilters((previous) => ({ ...previous, [key]: value }));
  };
  const setDateValue = (key) => (value) => {
    setFilters((previous) => ({ ...previous, [key]: value || '' }));
  };
  const option = (key, id, label, icon) => <label key={id} className="flex min-w-0 cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-slate-100 dark:hover:bg-slate-800">
    <input type="checkbox" checked={filters[key].includes(id)} onChange={(event) => {
      const checked = event.target.checked;
      setFilters((previous) => ({ ...previous, [key]: checked ? [...previous[key], id] : previous[key].filter((value) => value !== id) }));
    }} />
    {icon}<span className="truncate">{label}</span>
  </label>;

  return <ToolbarPopover label="Bộ lọc" icon={FunnelIcon} count={filterCount}>
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-semibold">Lọc công việc</h2>
      {filterCount > 0 && <button type="button" className="cursor-pointer font-medium text-blue-700 underline dark:text-blue-300" onClick={clearFilters}>Xóa bộ lọc</button>}
    </div>
    {!timelineFilters && <><label className="grid gap-1">Mã hoặc tên công việc
      <input type="search" className={controlClass} maxLength={200} value={filters.q} onChange={setValue('q')} />
    </label>
    <fieldset>
      <legend className="mb-1 font-semibold">Hạn chót</legend>
      <div className="grid grid-cols-2 gap-2">
        <div className="grid min-w-0 gap-1">
          <label htmlFor={dueFromId}>Từ ngày</label>
          <PlaneDatePicker
            id={dueFromId}
            ariaLabel="Từ ngày"
            value={filters.dueFrom}
            onChange={setDateValue('dueFrom')}
            placeholder="Từ ngày"
            triggerClassName="h-8 py-1 rounded-lg"
          />
        </div>
        <div className="grid min-w-0 gap-1">
          <label htmlFor={dueToId}>Đến ngày</label>
          <PlaneDatePicker
            id={dueToId}
            ariaLabel="Đến ngày"
            value={filters.dueTo}
            onChange={setDateValue('dueTo')}
            placeholder="Đến ngày"
            align="right"
            triggerClassName="h-8 py-1 rounded-lg"
          />
        </div>
      </div>
      {dueDateError && <p id={dateErrorId} className="mt-1 text-red-700 dark:text-red-300">{dueDateError}</p>}
    </fieldset></>}
    <fieldset>
      <legend className="mb-1 font-semibold">Trạng thái</legend>
      <div className="grid grid-cols-2 gap-1">
        {Object.entries(STATUS_GROUPS).map(([id, { label }]) => option('states', id, label, <PlaneStatusIcon stateGroup={id} />))}
      </div>
    </fieldset>
    <fieldset>
      <legend className="mb-1 font-semibold">Người phụ trách</legend>
      {membersStatus === 'loading' && <p role="status">Đang tải thành viên…</p>}
      {membersStatus === 'error' && <p role="alert">Chưa tải được thành viên. <button type="button" className="underline" onClick={refreshProjectMetadata}>Thử lại</button></p>}
      {membersStatus === 'ready' && !members.length && <p>Dự án chưa có thành viên.</p>}
      <div className="max-h-32 overflow-auto">
        {members.map((member) => option('assignees', member.id, member.name || member.id, <PlaneAvatar user={member} size="w-4 h-4" textSize="text-[8px]" />))}
      </div>
    </fieldset>
    <fieldset>
      <legend className="mb-1 font-semibold">Nhãn</legend>
      {labelsStatus === 'loading' && <p role="status">Đang tải nhãn…</p>}
      {labelsStatus === 'error' && <p role="alert">Chưa tải được nhãn. <button type="button" className="underline" onClick={() => void refreshLabels()}>Thử lại</button></p>}
      {labelsStatus === 'ready' && !labels.length && <p>Dự án chưa có nhãn.</p>}
      <div className="max-h-32 overflow-auto">
        {labels.map(({ id, name, color }) => option('labels', id, name, <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />))}
      </div>
    </fieldset>
    <fieldset>
      <legend className="mb-1 font-semibold">Độ ưu tiên</legend>
      <div className="grid grid-cols-2 gap-1">
        {Object.entries(priorities).map(([id, label]) => option('priorities', id.toLowerCase(), label, <PlanePriorityIcon priority={id.toLowerCase()} />))}
      </div>
    </fieldset>
  </ToolbarPopover>;
}
