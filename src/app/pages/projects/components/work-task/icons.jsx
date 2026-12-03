// Icon nét mảnh (stroke 1.3) giống bộ icon outline của Plane; dùng màu chữ hiện tại.
function Svg({ className = 'size-3.5', children }) {
  return (
    <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const ClockIcon = (p) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.75" />
    <path d="M8 5v3.25l2 1.25" />
  </Svg>
);
export const LinkIcon = (p) => (
  <Svg {...p}>
    <path d="M6.75 9.25a2.5 2.5 0 0 0 3.54 0l2-2a2.5 2.5 0 0 0-3.54-3.54l-.5.5" />
    <path d="M9.25 6.75a2.5 2.5 0 0 0-3.54 0l-2 2a2.5 2.5 0 0 0 3.54 3.54l.5-.5" />
  </Svg>
);
export const BlockerIcon = (p) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.75" />
    <path d="M4 12 12 4" />
  </Svg>
);
export const CalendarIcon = (p) => (
  <Svg {...p}>
    <rect x="2.75" y="3.5" width="10.5" height="9.75" rx="1.5" />
    <path d="M2.75 6.5h10.5M5.5 2.25v2.5M10.5 2.25v2.5" />
  </Svg>
);
export const PaperclipIcon = (p) => (
  <Svg {...p}>
    <path d="m12.5 7.5-4.6 4.6a3 3 0 0 1-4.25-4.25l4.95-4.95a2 2 0 0 1 2.83 2.83l-4.95 4.95a1 1 0 0 1-1.42-1.42L9.6 4.7" />
  </Svg>
);
export const PencilIcon = (p) => (
  <Svg {...p}>
    <path d="M10.5 3.25 12.75 5.5 6 12.25H3.75V10z" />
  </Svg>
);
export const TrashIcon = (p) => (
  <Svg {...p}>
    <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.25h5.8l.6-8.25" />
  </Svg>
);
export const CloseIcon = (p) => (
  <Svg {...p}>
    <path d="m4.5 4.5 7 7M11.5 4.5l-7 7" />
  </Svg>
);
export const CheckIcon = (p) => (
  <Svg {...p}>
    <path d="m3.75 8.25 2.75 2.75 5.75-6" />
  </Svg>
);
export const PlusIcon = (p) => (
  <Svg {...p}>
    <path d="M8 3.5v9M3.5 8h9" />
  </Svg>
);
export function PlayIcon({ className = 'size-3' }) {
  return (
    <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="M5 3.5v9l7-4.5-7-4.5Z" fill="currentColor" />
    </svg>
  );
}
export function StopIcon({ className = 'size-2.5' }) {
  return (
    <svg viewBox="0 0 10 10" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="10" height="10" rx="2" fill="currentColor" />
    </svg>
  );
}
