import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { STATUS_GROUPS } from 'src/features/kanban/constants';
import { DUE_FILTERS } from './myTasksQuery';

const control = 'h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-60 dark:border-slate-700 dark:bg-[#131b2e] dark:text-slate-100';
const label = 'flex min-w-0 flex-col gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300';
const panel = 'z-30 mt-1 w-64 max-w-[calc(100vw-2rem)] space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-lg dark:border-slate-700 dark:bg-[#131b2e]';

function ProjectOptions({ projects, value }) {
  return <>
    {value && !projects.some(({ id }) => id === value) && <option value={value}>Dự án đã chọn</option>}
    {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
  </>;
}

export function MyTaskFilters({
  search, onSearch, filters, setFilter, toggleFilter, clearFilters, hasFilters, projects, scopeProjectId,
  filterProjectId, setFilterProject, labelProjectId, setLabelProject, labelCatalog, retryLabels,
}) {
  const { states, labels, due, sortDir } = filters;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className={`${label} min-w-48 grow`}>
        Tìm công việc
        <input type="search" value={search} maxLength={200} onChange={(event) => onSearch(event.target.value)}
          placeholder="Mã hoặc tên công việc" className={control} />
      </label>
      {!scopeProjectId && <label className={`${label} w-48 max-w-full`}>
        Lọc dự án
        <select className={control} value={filterProjectId} onChange={(event) => setFilterProject(event.target.value)}>
          <option value="">Tất cả dự án</option>
          <ProjectOptions projects={projects} value={filterProjectId} />
        </select>
      </label>}
      <Popover className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Trạng thái</span>
        <PopoverButton className={`${control} cursor-pointer`} aria-label={`Trạng thái${states.length ? `, đã chọn ${states.length}` : ''}`}>
          {states.length ? `Đã chọn ${states.length}` : 'Mọi trạng thái'}
        </PopoverButton>
        <PopoverPanel anchor="bottom start" className={panel}>
          {Object.entries(STATUS_GROUPS).map(([value, option]) => (
            <label key={value} className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={states.includes(value)} onChange={() => toggleFilter('status', value)} />
              {option.label}
            </label>
          ))}
        </PopoverPanel>
      </Popover>
      <Popover className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Nhãn</span>
        <PopoverButton className={`${control} cursor-pointer`} aria-label={`Nhãn${labels.length ? `, đã chọn ${labels.length}` : ''}`}>
          {labels.length ? `Đã chọn ${labels.length}` : 'Mọi nhãn'}
        </PopoverButton>
        <PopoverPanel anchor="bottom start" className={panel}>
          {!scopeProjectId && !filterProjectId && projects.length > 0 && <label className={label}>
            Dự án của nhãn
            <select className={control} value={labelProjectId} onChange={(event) => setLabelProject(event.target.value)}>
              <ProjectOptions projects={projects} value={labelProjectId} />
            </select>
          </label>}
          {!labelProjectId && <p>Chưa có dự án để chọn nhãn.</p>}
          {labelProjectId && !labelCatalog && <p role="status">Đang tải nhãn…</p>}
          {labelCatalog?.error && <p role="alert">Không tải được nhãn. <button type="button" className="underline" onClick={retryLabels}>Thử lại</button></p>}
          {labelCatalog?.items?.length === 0 && <p>Dự án chưa có nhãn.</p>}
          <div className="max-h-52 space-y-2 overflow-auto">
            {labelCatalog?.items?.map(({ id, name, color }) => (
              <label key={id} className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={labels.includes(id)} disabled={labels.length >= 100 && !labels.includes(id)}
                  onChange={() => toggleFilter('labelId', id)} />
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                {name}
              </label>
            ))}
          </div>
          {labels.length > 0 && <button type="button" className="text-xs text-blue-700 underline dark:text-blue-300" onClick={() => setFilter('labelId', '')}>Bỏ lọc nhãn</button>}
        </PopoverPanel>
      </Popover>
      <label className={label}>
        Hạn chót
        <select className={control} value={due} onChange={(event) => setFilter('due', event.target.value === 'all' ? '' : event.target.value)}>
          {Object.entries(DUE_FILTERS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </label>
      <label className={label}>
        Sắp xếp theo hạn
        <select className={control} value={sortDir} onChange={(event) => setFilter('sortDir', event.target.value === 'asc' ? '' : event.target.value)}>
          <option value="asc">Hạn gần nhất trước</option>
          <option value="desc">Hạn xa nhất trước</option>
        </select>
      </label>
      {hasFilters && <button type="button" className="h-9 text-sm font-medium text-blue-700 hover:underline dark:text-blue-300" onClick={clearFilters}>Xóa bộ lọc</button>}
    </div>
  );
}
