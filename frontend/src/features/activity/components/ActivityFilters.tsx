import { memo, type Dispatch } from 'react';
import { PlaneDatePicker } from 'app/pages/projects/components/PlaneDatePicker';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import type { ActivityFilterState } from '../types';
import { ACTION_LABELS, FILTER_ACTIONS, countActiveFilters, dateRangeError, type FilterAction } from '../utils';

export interface ActorOption {
  id: string;
  name: string;
}

export interface ActivityFiltersProps {
  value: ActivityFilterState;
  dispatch: Dispatch<FilterAction>;
  actors?: ActorOption[];
}

function ActivityFiltersImpl({ value, dispatch, actors = [] }: ActivityFiltersProps) {
  const active = countActiveFilters(value);
  const rangeInvalid = dateRangeError(value) !== null;
  const setVal = (name: keyof ActivityFilterState) => (nextValue: string) =>
    dispatch({ type: 'set', field: name, value: nextValue });

  return (
    <section aria-label="Bộ lọc nhật ký" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <PlaneDropdown
          ariaLabel="Người thực hiện"
          value={value.actorId}
          onChange={setVal('actorId')}
          variant="select"
          showSearch={actors.length > 5}
          searchPlaceholder="Tìm thành viên..."
          className="min-w-[150px] max-w-[220px]"
          dropdownWidth="w-60"
          triggerClassName="h-8 py-1 rounded-md"
          options={[
            { value: '', label: 'Mọi người' },
            ...actors.map((actor) => ({
              value: actor.id,
              label: actor.name,
            })),
          ]}
        />
        <PlaneDropdown
          ariaLabel="Hành động"
          value={value.action}
          onChange={setVal('action')}
          variant="select"
          searchPlaceholder="Tìm hành động..."
          className="min-w-[180px] max-w-[260px]"
          dropdownWidth="w-64"
          triggerClassName="h-8 py-1 rounded-md"
          options={[
            { value: '', label: 'Mọi hành động' },
            ...FILTER_ACTIONS.map((action) => ({
              value: action,
              label: ACTION_LABELS[action] ?? action,
            })),
          ]}
        />
        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          <span>Từ</span>
          <PlaneDatePicker
            ariaLabel="Từ ngày"
            value={value.from}
            onChange={setVal('from')}
            className="w-[148px]"
            triggerClassName="h-8 py-1 rounded-md"
          />
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          <span>Đến</span>
          <PlaneDatePicker
            ariaLabel="Đến ngày"
            value={value.to}
            onChange={setVal('to')}
            align="right"
            className="w-[148px]"
            triggerClassName="h-8 py-1 rounded-md"
          />
        </div>
        {active > 0 && (
          <button
            type="button"
            onClick={() => dispatch({ type: 'reset' })}
            className="rounded px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
          >
            Xóa bộ lọc ({active})
          </button>
        )}
        {rangeInvalid && (
          <span role="alert" className="text-xs text-rose-600">
            Ngày bắt đầu phải trước hoặc bằng ngày kết thúc
          </span>
        )}
      </div>
    </section>
  );
}

export const ActivityFilters = memo(ActivityFiltersImpl);
