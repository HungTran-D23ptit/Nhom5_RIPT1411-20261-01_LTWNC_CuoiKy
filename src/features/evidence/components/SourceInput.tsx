import type { EvidenceType } from '../types';
import { EVIDENCE_FILE_ACCEPT, formatBytes } from '../utils';

export interface SourceValue {
  kind: EvidenceType;
  file: File | null;
  url: string;
}

export interface SourceInputProps {
  value: SourceValue;
  onChange: (value: SourceValue) => void;
  error?: string | null;
  /** Edit mode allows leaving the source untouched. */
  optional?: boolean;
  disabled?: boolean;
}

const tab = (active: boolean) =>
  `flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
    active ? 'bg-white text-indigo-700 shadow-sm dark:bg-[#1e293b] dark:text-indigo-300' : 'text-slate-500 hover:text-slate-700'
  }`;

export function SourceInput({ value, onChange, error, optional = false, disabled = false }: SourceInputProps) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="mb-1 text-xs font-medium text-slate-700 dark:text-slate-200">
        Nguồn minh chứng {optional && <span className="font-normal text-slate-400">(để trống nếu không đổi)</span>}
      </legend>
      <div role="tablist" className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#0b1220]">
        <button
          type="button"
          role="tab"
          aria-selected={value.kind === 'FILE'}
          className={tab(value.kind === 'FILE')}
          onClick={() => onChange({ kind: 'FILE', file: value.file, url: '' })}
        >
          Tải tệp lên
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={value.kind === 'LINK'}
          className={tab(value.kind === 'LINK')}
          onClick={() => onChange({ kind: 'LINK', file: null, url: value.url })}
        >
          Dán liên kết
        </button>
      </div>
      {value.kind === 'FILE' ? (
        <div>
          <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500 hover:border-indigo-400 dark:border-slate-700">
            <span className="font-medium text-indigo-600 dark:text-indigo-300">
              {value.file ? value.file.name : 'Chọn tệp từ máy'}
            </span>
            <span>{value.file ? formatBytes(value.file.size) : 'PDF, JPG, PNG, TXT, DOCX, XLSX — tối đa 10 MB'}</span>
            <input
              type="file"
              aria-label="Tệp minh chứng"
              accept={EVIDENCE_FILE_ACCEPT}
              className="sr-only"
              onChange={(event) => onChange({ kind: 'FILE', file: event.target.files?.[0] ?? null, url: '' })}
            />
          </label>
        </div>
      ) : (
        <input
          type="url"
          aria-label="Đường dẫn minh chứng"
          value={value.url}
          onChange={(event) => onChange({ kind: 'LINK', file: null, url: event.target.value })}
          placeholder="https://drive.google.com/…"
          className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-[#0b1220]"
        />
      )}
      {error && (
        <p role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export const emptySource = (kind: EvidenceType = 'FILE'): SourceValue => ({ kind, file: null, url: '' });
