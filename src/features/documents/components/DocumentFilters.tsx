import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { memo, type Dispatch } from 'react';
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
        <select aria-label="Loại tệp" value={value.mimeType} onChange={set('mimeType')} className={field}>
          <option value="">Mọi loại tệp</option>
          {MIME_FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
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
        <select aria-label="Sắp xếp theo" value={value.sortBy} onChange={set('sortBy')} className={field}>
          {DOCUMENT_SORT_FIELDS.map((fieldName) => (
            <option key={fieldName} value={fieldName}>
              {SORT_LABELS[fieldName]}
            </option>
          ))}
        </select>
        <select aria-label="Thứ tự" value={value.order} onChange={set('order')} className={field}>
          <option value="desc">Giảm dần</option>
          <option value="asc">Tăng dần</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
        <label className="flex items-center gap-1">
          Từ
          <input
            type="date"
            aria-label="Từ ngày"
            value={value.uploadedFrom}
            onChange={set('uploadedFrom')}
            className={field}
          />
        </label>
        <label className="flex items-center gap-1">
          Đến
          <input
            type="date"
            aria-label="Đến ngày"
            value={value.uploadedTo}
            onChange={set('uploadedTo')}
            className={field}
          />
        </label>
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
