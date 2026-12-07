/** @param {{ data?: { id: string; name: string; value: number; color: string }[], size?: 'sm' | 'md' | 'lg' | 'xl', className?: string }} props */
export function SegmentedProgress({ data = [], size = 'sm', className = '' }) {
  const sizeClasses = {
    sm: 'h-2',
    md: 'h-2.5',
    lg: 'h-3.5',
    xl: 'h-4',
  };

  const total = data.reduce((sum, segment) => sum + Math.max(segment.value, 0), 0);
  const visibleSegments = total > 0 ? data.filter((segment) => segment.value > 0) : [];

  return (
    <div
      role="group"
      className={`flex w-full gap-[2px] rounded-xs bg-[#e2e8f0] dark:bg-[#1e293b] p-[2px] ${sizeClasses[size] || sizeClasses.sm} ${className}`}
    >
      {visibleSegments.length === 0 ? (
        <div className="h-full w-full rounded-xs bg-[#cbd5e1] dark:bg-[#334155] opacity-30" />
      ) : (
        visibleSegments.map((segment) => (
          <div
            key={segment.id}
            style={{
              width: `${(segment.value / total) * 100}%`,
              backgroundColor: segment.color,
            }}
            title={`${segment.name}: ${segment.value}`}
            className="h-full first:rounded-l-xs last:rounded-r-xs transition-all duration-300 hover:opacity-85"
          />
        ))
      )}
    </div>
  );
}

