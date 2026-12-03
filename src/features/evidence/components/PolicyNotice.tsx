import { InformationCircleIcon } from '@heroicons/react/24/outline';

/**
 * The gateway does not expose workspace `policies/evidence`, so the active mode cannot be read here.
 * We explain all three modes; the BE enforces the real one (409 / 410 on submit).
 */
export function PolicyNotice() {
  return (
    <div className="flex gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
      <InformationCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-1">
        <p className="font-semibold">Chính sách minh chứng do Chủ dự án thiết lập</p>
        <ul className="list-disc space-y-0.5 pl-4">
          <li>
            <b>Tùy chọn</b>: có thể nộp bất cứ lúc nào.
          </li>
          <li>
            <b>Trước khi duyệt</b>: phải nộp trước khi task được duyệt hoàn thành.
          </li>
          <li>
            <b>Bổ sung sau duyệt</b>: được nộp thêm sau khi task hoàn thành trong thời hạn cho phép.
          </li>
        </ul>
        <p>Nếu vi phạm chính sách của dự án, hệ thống sẽ từ chối và hiển thị lý do.</p>
      </div>
    </div>
  );
}
