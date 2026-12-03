import { useEffect, useId } from 'react';

/** Khối thu gọn kiểu Plane (EntityDetailWidgetSection): tiêu đề + số đếm + mũi tên, ngăn cách bằng đường kẻ. */
export function WidgetSection({ title, count, isOpen, onToggle, accessory, actions, children }) {
  const contentId = useId();
  return (
    <section className="flex w-full flex-col gap-3 border-b border-[#e2e8f0] py-4 first:pt-0 last:border-0 dark:border-[#1e293b]">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            className="flex items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[#3f76ff]"
            onClick={onToggle}
            aria-expanded={isOpen}
            aria-controls={isOpen ? contentId : undefined}
          >
            <span className="text-xs font-medium text-[#0f172a] dark:text-[#f8fafc]">{title}</span>
            {count > 0 && <span className="text-xs font-medium text-[#94a3b8]">{count}</span>}
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className={`size-4 shrink-0 text-[#94a3b8] transition-transform duration-200 ${isOpen ? '' : '-rotate-90'}`}
            >
              <path d="M4.5 6.5 8 10l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {accessory}
        </div>
        {isOpen && actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
      </div>
      {isOpen && <div id={contentId}>{children}</div>}
    </section>
  );
}

/** Dòng danh sách kiểu Plane (issue list item): cao tối thiểu 36px, nền đổi màu khi rê chuột. */
export function ListRow({ children, className = '' }) {
  return (
    <div className={`group flex min-h-9 items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-[#f8fafc] dark:hover:bg-[#1a2333] ${className}`}>
      {children}
    </div>
  );
}

/** Nhãn quan hệ/trạng thái giống Plane: nền nhạt, chữ đậm vừa. */
// Màu chấm theo bảng màu chung của dự án (xanh #3f76ff, xanh lá #10b981, vàng #F59E0B, đỏ #ef4444).
const DOT = {
  neutral: 'bg-[#94a3b8]',
  accent: 'bg-[#3f76ff]',
  success: 'bg-[#10b981]',
  warning: 'bg-[#F59E0B]',
  danger: 'bg-[#ef4444]',
};

/** Nhãn trạng thái dịu: viền xám, nền trắng, chấm màu nhỏ phía trước (giống các trang khác). */
export function Badge({ tone = 'neutral', children }) {
  return (
    <span className="inline-flex h-5 shrink-0 items-center gap-1.5 rounded border border-[#e2e8f0] bg-white px-1.5 text-[11px] font-medium text-[#475569] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8]">
      <span className={`size-1.5 rounded-full ${DOT[tone] || DOT.neutral}`} aria-hidden="true" />
      {children}
    </span>
  );
}

/** Ô thuộc tính dạng nút viền (như property chip của Plane). */
export function PropertyChip({ children, title }) {
  return (
    <span
      title={title}
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-[#e2e8f0] px-1.5 text-[11px] text-[#475569] dark:border-[#1e293b] dark:text-[#94a3b8]"
    >
      {children}
    </span>
  );
}

export function InlineError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-2 rounded-md border border-[#fee2e2] bg-[#fef2f2] px-2.5 py-1.5 text-[11px] text-[#b91c1c] dark:border-[#450a0a] dark:bg-[#450a0a]/40 dark:text-[#f87171]">
      {message}
    </p>
  );
}

export function EmptyText({ children }) {
  return <p className="px-1.5 py-1 text-xs text-[#94a3b8]">{children}</p>;
}

/** Hộp thoại giữa màn hình kiểu Plane: Esc/nhấn nền để đóng. */
export function Modal({ open, onClose, title, children, footer, width = 'max-w-xl' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${width} rounded-lg border border-[#e2e8f0] bg-white shadow-xl dark:border-[#1e293b] dark:bg-[#131b2e]`}>
        <div className="space-y-3 p-5">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-[#e2e8f0] px-5 py-3 dark:border-[#1e293b]">{footer}</div>}
      </div>
    </div>
  );
}
