import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { memo, type Dispatch } from 'react';
import { PlaneDatePicker } from 'app/pages/projects/components/PlaneDatePicker';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { useEvidenceProject } from '../context';
import { EVIDENCE_STATUSES, EVIDENCE_TYPES, type EvidenceFilterState } from '../types';
import { STATUS_LABELS, TYPE_LABELS, countActiveFilters, dateRangeError, type FilterAction } from '../utils';

export interface EvidenceFiltersProps {
  value: EvidenceFilterState;
  dispatch: Dispatch<FilterAction>;
}

const field =
  'h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-200';

function EvidenceFiltersImpl({ value, dispatch }: EvidenceFiltersProps) {
  const { tasks, requirements, role } = useEvidenceProject();
  const active = countActiveFilters(value);
  const rangeInvalid = dateRangeError(value) !== null;
  const set = (name: Exclude<keyof EvidenceFilterState, 'mine'>) => (event: { target: { value: string } }) =>
    dispatch({ type: 'set', field: name, value: event.target.value });
  const setVal = (name: Exclude<keyof EvidenceFilterState, 'mine'>) => (nextValue: string) =>
    dispatch({ type: 'set', field: name, value: nextValue });

  return (
    <section aria-label="Bộ lọc minh chứng" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">Tìm theo tên hoặc mã</span>
          <MagnifyingGlassIcon className="pointer-events-none absolute left-2 top-2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={value.search}
            onChange={set('search')}
            placeholder="Tìm theo tên, mô tả hoặc mã EV-…"
            className={`${field} w-full pl-7`}
          />
        </label>
        <PlaneDropdown
          ariaLabel="Trạng thái"
          value={value.status}
          onChange={setVal('status')}
          variant="select"
          showSearch={false}
          className="min-w-[140px]"
          dropdownWidth="w-48"
          triggerClassName="h-8 py-1 rounded-md"
          options={[
            { value: '', label: 'Mọi trạng thái' },
            ...EVIDENCE_STATUSES.map((s) => ({
              value: s,
              label: STATUS_LABELS[s],
            })),
          ]}
        />
        <PlaneDropdown
          ariaLabel="Loại"
          value={value.type}
          onChange={setVal('type')}
          variant="select"
          showSearch={false}
          className="min-w-[120px]"
          dropdownWidth="w-44"
          triggerClassName="h-8 py-1 rounded-md"
          options={[
            { value: '', label: 'Mọi loại' },
            ...EVIDENCE_TYPES.map((t) => ({
              value: t,
              label: TYPE_LABELS[t],
            })),
          ]}
        />
        <PlaneDropdown
          ariaLabel="Task"
          value={value.taskId}
          onChange={setVal('taskId')}
          variant="select"
          searchPlaceholder="Tìm task..."
          className="min-w-[150px] max-w-[220px]"
          dropdownWidth="w-64"
          triggerClassName="h-8 py-1 rounded-md"
          options={[
            { value: '', label: 'Mọi task' },
            ...tasks.map((t) => ({
              value: t.id,
              label: [t.code, t.title].filter(Boolean).join(' · '),
            })),
          ]}
        />
        <PlaneDropdown
          ariaLabel="Yêu cầu"
          value={value.requirementId}
          onChange={setVal('requirementId')}
          variant="select"
          searchPlaceholder="Tìm yêu cầu..."
          align="right"
          className="min-w-[150px] max-w-[220px]"
          dropdownWidth="w-64"
          triggerClassName="h-8 py-1 rounded-md"
          options={[
            { value: '', label: 'Mọi yêu cầu' },
            ...requirements.map((r) => ({
              value: r.id,
              label: `${r.code} · ${r.title}`,
            })),
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-1.5">
          <span>Từ</span>
          <PlaneDatePicker
            ariaLabel="Từ ngày"
            value={value.createdFrom}
            onChange={setVal('createdFrom')}
            className="w-[148px]"
            triggerClassName="h-8 py-1 rounded-md"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span>Đến</span>
          <PlaneDatePicker
            ariaLabel="Đến ngày"
            value={value.createdTo}
            onChange={setVal('createdTo')}
            className="w-[148px]"
            triggerClassName="h-8 py-1 rounded-md"
          />
        </div>
        {role !== 'VIEWER' && (
          <label className="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={value.mine} onChange={() => dispatch({ type: 'toggleMine' })} />
            Chỉ minh chứng của tôi
          </label>
        )}
        {active > 0 && (
          <button
            type="button"
            onClick={() => dispatch({ type: 'reset' })}
            className="rounded px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
          >
            Xóa bộ lọc ({active})
          </button>
        )}
        {rangeInvalid && (
          <span role="alert" className="text-rose-600">
            Ngày bắt đầu phải trước hoặc bằng ngày kết thúc
          </span>
        )}
      </div>
    </section>
  );
}

export const EvidenceFilters = memo(EvidenceFiltersImpl);
