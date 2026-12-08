import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { memo, type Dispatch } from 'react';
import { PlaneDatePicker } from 'app/pages/projects/components/PlaneDatePicker';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { DOCUMENT_SORT_FIELDS, type DocumentFilterState } from '../types';
import { useDocumentsProject } from '../context';
import {
  MIME_FILTER_OPTIONS,
  SORT_LABELS,
  countActiveFilters,
  dateRangeError,
  type FilterAction,
} from '../utils';

export interface DocumentFiltersProps {
  value: DocumentFilterState;
  dispatch: Dispatch<FilterAction>;
}

const field =
  'h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-200';

function DocumentFiltersImpl({ value, dispatch }: DocumentFiltersProps) {
  const { role } = useDocumentsProject();
  const active = countActiveFilters(value);
  const rangeInvalid = dateRangeError(value) !== null;
  const set = (name: Exclude<keyof DocumentFilterState, 'mine'>) => (event: { target: { value: string } }) =>
    dispatch({ type: 'set', field: name, value: event.target.value });
  const setVal = (name: Exclude<keyof DocumentFilterState, 'mine'>) => (nextValue: string) =>
    dispatch({ type: 'set', field: name, value: nextValue });

  return (
    <section aria-label="Bộ lọc tài liệu" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">Tìm theo tiêu đề, mô tả, tên tệp hoặc thẻ</span>
          <MagnifyingGlassIcon className="pointer-events-none absolute left-2 top-2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={value.q}
            onChange={set('q')}
            placeholder="Tìm theo tiêu đề, mô tả, tên tệp hoặc thẻ…"
            className={`${field} w-full pl-7`}
          />
        </label>
        <PlaneDropdown
          ariaLabel="Loại tệp"
          value={value.mimeType}
          onChange={setVal('mimeType')}
          variant="select"
          searchPlaceholder="Tìm loại tệp..."
          className="min-w-[140px]"
          dropdownWidth="w-56"
          triggerClassName="h-8 py-1 rounded-md"
          options={[
            { value: '', label: 'Mọi loại tệp' },
            ...MIME_FILTER_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
            })),
          ]}
        />
        <label className="flex items-center gap-1">
          <span className="sr-only">Thẻ</span>
          <input
            type="text"
            aria-label="Thẻ"
            value={value.tag}
            onChange={set('tag')}
            placeholder="Thẻ…"
            className={`${field} w-28`}
          />
        </label>
        <PlaneDropdown
          ariaLabel="Sắp xếp theo"
          value={value.sortBy}
          onChange={setVal('sortBy')}
          variant="select"
          showSearch={false}
          className="min-w-[140px]"
          dropdownWidth="w-48"
          triggerClassName="h-8 py-1 rounded-md"
          options={DOCUMENT_SORT_FIELDS.map((fieldName) => ({
            value: fieldName,
            label: SORT_LABELS[fieldName],
          }))}
        />
        <PlaneDropdown
          ariaLabel="Thứ tự"
          value={value.order}
          onChange={setVal('order')}
          variant="select"
          showSearch={false}
          align="right"
          className="min-w-[115px]"
          dropdownWidth="w-36"
          triggerClassName="h-8 py-1 rounded-md"
          options={[
            { value: 'desc', label: 'Giảm dần' },
            { value: 'asc', label: 'Tăng dần' },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-1.5">
          <span>Từ</span>
          <PlaneDatePicker
            ariaLabel="Từ ngày"
            value={value.uploadedFrom}
            onChange={setVal('uploadedFrom')}
            className="w-[148px]"
            triggerClassName="h-8 py-1 rounded-md"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span>Đến</span>
          <PlaneDatePicker
            ariaLabel="Đến ngày"
            value={value.uploadedTo}
            onChange={setVal('uploadedTo')}
            className="w-[148px]"
            triggerClassName="h-8 py-1 rounded-md"
          />
        </div>
        {role !== 'VIEWER' && (
          <label className="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={value.mine} onChange={() => dispatch({ type: 'toggleMine' })} />
            Chỉ tài liệu của tôi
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

export const DocumentFilters = memo(DocumentFiltersImpl);
