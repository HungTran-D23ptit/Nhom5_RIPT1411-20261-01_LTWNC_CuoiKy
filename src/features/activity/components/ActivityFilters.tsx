import { memo, type Dispatch } from 'react';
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

const field =
  'h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-200';

function ActivityFiltersImpl({ value, dispatch, actors = [] }: ActivityFiltersProps) {
  const active = countActiveFilters(value);
  const rangeInvalid = dateRangeError(value) !== null;
  const set = (name: keyof ActivityFilterState) => (event: { target: { value: string } }) =>
    dispatch({ type: 'set', field: name, value: event.target.value });

  return (
    <section aria-label="Bộ lọc nhật ký" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Người thực hiện" value={value.actorId} onChange={set('actorId')} className={`${field} max-w-[220px]`}>
          <option value="">Mọi người</option>
          {actors.map((actor) => (
            <option key={actor.id} value={actor.id}>
              {actor.name}
            </option>
          ))}
        </select>
        <select aria-label="Hành động" value={value.action} onChange={set('action')} className={`${field} max-w-[240px]`}>
          <option value="">Mọi hành động</option>
          {FILTER_ACTIONS.map((action) => (
            <option key={action} value={action}>
              {ACTION_LABELS[action]}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
          Từ
          <input type="date" aria-label="Từ ngày" value={value.from} onChange={set('from')} className={field} />
        </label>
        <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
          Đến
          <input type="date" aria-label="Đến ngày" value={value.to} onChange={set('to')} className={field} />
        </label>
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
