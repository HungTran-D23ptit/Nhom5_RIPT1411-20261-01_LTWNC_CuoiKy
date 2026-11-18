export function PlanePriorityIcon({ priority, className = 'w-4 h-4' }) {
  const p = (priority || '').toLowerCase();

  if (p === 'urgent') {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 text-[#EF4444] ${className}`} title="Urgent">
        <svg className="w-full h-full" viewBox="0 0 16 16" fill="currentColor">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M3 2.5C3 1.67157 3.67157 1 4.5 1H11.5C12.3284 1 13 1.67157 13 2.5V9.82843C13 10.2262 12.842 10.6077 12.5607 10.8891L8.70711 14.7426C8.31658 15.1332 7.68342 15.1332 7.29289 14.7426L3.43934 10.8891C3.15799 10.6077 3 10.2262 3 9.82843V2.5ZM8 3.25C8.41421 3.25 8.75 3.58579 8.75 4V8C8.75 8.41421 8.41421 8.75 8 8.75C7.58579 8.75 7.25 8.41421 7.25 8V4C7.25 3.58579 7.58579 3.25 8 3.25ZM8 11.5C8.55228 11.5 9 11.0523 9 10.5C9 9.94772 8.55228 9.5 8 9.5C7.44772 9.5 7 9.94772 7 10.5C7 11.0523 7.44772 11.5 8 11.5Z"
          />
        </svg>
      </span>
    );
  }

  if (p === 'high') {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 text-[#F97316] ${className}`} title="High">
        <svg className="w-full h-full" viewBox="0 0 16 16" fill="currentColor">
          <rect x="2" y="10" width="3" height="4.5" rx="0.75" />
          <rect x="6.5" y="6.5" width="3" height="8" rx="0.75" />
          <rect x="11" y="3" width="3" height="11.5" rx="0.75" />
        </svg>
      </span>
    );
  }

  if (p === 'medium') {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 text-[#F59E0B] ${className}`} title="Medium">
        <svg className="w-full h-full" viewBox="0 0 16 16" fill="currentColor">
          <rect x="2" y="10" width="3" height="4.5" rx="0.75" fill="#CBD5E1" className="dark:fill-[#334155]" />
          <rect x="6.5" y="6.5" width="3" height="8" rx="0.75" />
          <rect x="11" y="3" width="3" height="11.5" rx="0.75" />
        </svg>
      </span>
    );
  }

  if (p === 'low') {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 text-[#3B82F6] ${className}`} title="Low">
        <svg className="w-full h-full" viewBox="0 0 16 16" fill="currentColor">
          <rect x="2" y="10" width="3" height="4.5" rx="0.75" fill="#CBD5E1" className="dark:fill-[#334155]" />
          <rect x="6.5" y="6.5" width="3" height="8" rx="0.75" fill="#CBD5E1" className="dark:fill-[#334155]" />
          <rect x="11" y="3" width="3" height="11.5" rx="0.75" />
        </svg>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center justify-center shrink-0 text-[#94A3B8] ${className}`} title="None">
      <svg className="w-full h-full" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="8" cy="8" r="4.5" strokeDasharray="2.5 2.5" />
      </svg>
    </span>
  );
}
