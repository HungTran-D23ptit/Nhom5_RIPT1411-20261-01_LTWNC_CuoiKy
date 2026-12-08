import { useId } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { STATUS_GROUPS } from 'src/features/kanban/constants';
import { DUE_FILTERS } from './myTasksQuery';

const control = 'h-9 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-xs text-[#0f172a] focus-visible:outline-2 focus-visible:outline-[#3f76ff] disabled:opacity-60 dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc]';
const triggerButton = 'inline-flex h-9 items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-xs font-medium text-[#0f172a] transition-colors hover:border-[#cbd5e1] focus-visible:outline-2 focus-visible:outline-[#3f76ff] cursor-pointer dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc] dark:hover:border-[#334155]';
const label = 'flex min-w-0 flex-col gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300';
const panel = 'z-50 mt-1.5 w-64 max-w-[calc(100vw-2rem)] space-y-1.5 rounded-2xl border border-[#e2e8f0] bg-white p-2.5 text-xs shadow-2xl ring-1 ring-black/5 dark:border-[#1e293b] dark:bg-[#0c111d]';

const SORT_DIR_OPTIONS = [
  { value: 'asc', label: 'Hạn gần nhất trước' },
  { value: 'desc', label: 'Hạn xa nhất trước' },
];

const DUE_FILTER_OPTIONS = Object.entries(DUE_FILTERS).map(([value, text]) => ({
  value,
  label: text,
}));

function ChevronIcon({ open }) {
  return (
    <svg
      className={`h-3.5 w-3.5 text-[#64748b] transition-transform dark:text-[#94a3b8] shrink-0 ${open ? 'rotate-180' : ''}`}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function MyTaskFilters({
  search, onSearch, filters, setFilter, toggleFilter, clearFilters, hasFilters, projects, scopeProjectId,
  filterProjectId, setFilterProject, labelProjectId, setLabelProject, labelCatalog, retryLabels,
}) {
  const { states, labels, due, sortDir } = filters;
  const projectFilterId = useId();
  const labelProjectSelectId = useId();
  const dueFilterId = useId();
  const sortDirId = useId();

  const projectFilterOptions = [
    { value: '', label: 'Tất cả dự án' },
    ...(filterProjectId && !projects.some(({ id }) => id === filterProjectId)
      ? [{ value: filterProjectId, label: 'Dự án đã chọn' }]
      : []),
    ...projects.map(({ id, name }) => ({ value: id, label: name })),
  ];

  const labelProjectOptions = [
    ...(labelProjectId && !projects.some(({ id }) => id === labelProjectId)
      ? [{ value: labelProjectId, label: 'Dự án đã chọn' }]
      : []),
    ...projects.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className={`${label} min-w-48 grow`}>
        Tìm công việc
        <input type="search" value={search} maxLength={200} onChange={(event) => onSearch(event.target.value)}
          placeholder="Mã hoặc tên công việc" className={control} />
      </label>
      {!scopeProjectId && (
        <div className={`${label} w-52 max-w-full`}>
          <label htmlFor={projectFilterId}>Lọc dự án</label>
          <PlaneDropdown
            id={projectFilterId}
            value={filterProjectId}
            onChange={(value) => setFilterProject(value)}
            variant="select"
            showSearch={projects.length > 5}
            searchPlaceholder="Tìm dự án..."
            dropdownWidth="w-72"
            triggerClassName="h-9 py-1.5 rounded-lg"
            options={projectFilterOptions}
          />
        </div>
      )}
      <Popover className="flex flex-col gap-1.5">
        {({ open }) => (
          <>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Trạng thái</span>
            <PopoverButton
              className={`${triggerButton} min-w-36`}
              aria-label={`Trạng thái${states.length ? `, đã chọn ${states.length}` : ''}`}
            >
              <span className="truncate">{states.length ? `Đã chọn ${states.length}` : 'Mọi trạng thái'}</span>
              <ChevronIcon open={open} />
            </PopoverButton>
            <PopoverPanel anchor="bottom start" className={panel}>
              {Object.entries(STATUS_GROUPS).map(([value, option]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-[#0f172a] hover:bg-[#f8fafc] dark:text-[#cbd5e1] dark:hover:bg-[#131b2e]"
                >
                  <input type="checkbox" checked={states.includes(value)} onChange={() => toggleFilter('status', value)} />
                  {option.label}
                </label>
              ))}
            </PopoverPanel>
          </>
        )}
      </Popover>
      <Popover className="flex flex-col gap-1.5">
        {({ open }) => (
          <>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Nhãn</span>
            <PopoverButton
              className={`${triggerButton} min-w-32`}
              aria-label={`Nhãn${labels.length ? `, đã chọn ${labels.length}` : ''}`}
            >
              <span className="truncate">{labels.length ? `Đã chọn ${labels.length}` : 'Mọi nhãn'}</span>
              <ChevronIcon open={open} />
            </PopoverButton>
            <PopoverPanel anchor="bottom start" className={panel}>
              {!scopeProjectId && !filterProjectId && projects.length > 0 && (
                <div className={`${label} pb-1.5`}>
                  <label htmlFor={labelProjectSelectId}>Dự án của nhãn</label>
                  <PlaneDropdown
                    id={labelProjectSelectId}
                    value={labelProjectId}
                    onChange={(value) => setLabelProject(value)}
                    variant="select"
                    showSearch={projects.length > 5}
                    searchPlaceholder="Tìm dự án..."
                    dropdownWidth="w-full min-w-56"
                    triggerClassName="h-8 py-1 rounded-lg"
                    options={labelProjectOptions}
                  />
                </div>
              )}
              {!labelProjectId && <p className="px-1 py-1 text-[#64748b]">Chưa có dự án để chọn nhãn.</p>}
              {labelProjectId && !labelCatalog && <p role="status" className="px-1 py-1 text-[#64748b]">Đang tải nhãn…</p>}
              {labelCatalog?.error && <p role="alert" className="px-1 py-1 text-rose-600">Không tải được nhãn. <button type="button" className="underline" onClick={retryLabels}>Thử lại</button></p>}
              {labelCatalog?.items?.length === 0 && <p className="px-1 py-1 text-[#64748b]">Dự án chưa có nhãn.</p>}
              <div className="max-h-52 space-y-0.5 overflow-auto">
                {labelCatalog?.items?.map(({ id, name, color }) => (
                  <label
                    key={id}
                    className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-[#0f172a] hover:bg-[#f8fafc] dark:text-[#cbd5e1] dark:hover:bg-[#131b2e]"
                  >
                    <input type="checkbox" checked={labels.includes(id)} disabled={labels.length >= 100 && !labels.includes(id)}
                      onChange={() => toggleFilter('labelId', id)} />
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                    <span className="truncate">{name}</span>
                  </label>
                ))}
              </div>
              {labels.length > 0 && (
                <button
                  type="button"
                  className="px-2 pt-1 text-xs font-medium text-[#3f76ff] hover:underline"
                  onClick={() => setFilter('labelId', '')}
                >
                  Bỏ lọc nhãn
                </button>
              )}
            </PopoverPanel>
          </>
        )}
      </Popover>
      <div className={`${label} w-44 max-w-full`}>
        <label htmlFor={dueFilterId}>Hạn chót</label>
        <PlaneDropdown
          id={dueFilterId}
          value={due}
          onChange={(value) => setFilter('due', value === 'all' ? '' : value)}
          variant="select"
          showSearch={false}
          dropdownWidth="w-52"
          triggerClassName="h-9 py-1.5 rounded-lg"
          options={DUE_FILTER_OPTIONS}
        />
      </div>
      <div className={`${label} w-48 max-w-full`}>
        <label htmlFor={sortDirId}>Sắp xếp theo hạn</label>
        <PlaneDropdown
          id={sortDirId}
          value={sortDir}
          onChange={(value) => setFilter('sortDir', value === 'asc' ? '' : value)}
          variant="select"
          showSearch={false}
          dropdownWidth="w-52"
          align="right"
          triggerClassName="h-9 py-1.5 rounded-lg"
          options={SORT_DIR_OPTIONS}
        />
      </div>
      {hasFilters && <button type="button" className="h-9 text-xs font-semibold text-[#3f76ff] hover:underline cursor-pointer" onClick={clearFilters}>Xóa bộ lọc</button>}
    </div>
  );
}
