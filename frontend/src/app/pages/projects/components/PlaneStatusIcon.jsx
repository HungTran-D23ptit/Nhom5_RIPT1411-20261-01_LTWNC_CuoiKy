function DashedCircle({ center, color, percentage = 0, totalSegments = 15 }) {
  const validPercentage = Math.max(0, Math.min(100, percentage));
  const segments = [];
  const angleIncrement = 360 / totalSegments;

  for (let i = 0; i < totalSegments; i++) {
    const angle = i * angleIncrement - 90;
    const segmentStartPercentage = (i / totalSegments) * 100;
    const isSegmentVisible = segmentStartPercentage >= validPercentage;

    if (isSegmentVisible) {
      segments.push(
        <g key={i} transform={`translate(${center} ${center}) rotate(${angle})`}>
          <line x1={5.75} y1="0" x2={6.5} y2="0" stroke={color} strokeWidth={1.21} strokeLinecap="round" />
        </g>
      );
    }
  }

  return <g>{segments}</g>;
}

function ProgressCircle({ center, radius, color, strokeWidth, circumference, dashOffset }) {
  return (
    <circle
      cx={center}
      cy={center}
      r={radius}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeDasharray={circumference}
      strokeDashoffset={dashOffset}
      strokeLinecap="round"
      transform={`rotate(-90 ${center} ${center})`}
    />
  );
}

export function PlaneStatusIcon({ columnId, stateGroup, className = 'w-4 h-4' }) {
  const normalizedId = String(columnId || '').toLowerCase();
  const normalizedGroup = String(stateGroup || '').toUpperCase();
  const group =
    normalizedGroup === 'DONE' || normalizedGroup === 'COMPLETED' || normalizedId.includes('done')
      ? 'completed'
      : normalizedGroup === 'REVIEW' || normalizedId.includes('review')
      ? 'review'
      : normalizedGroup === 'IN_PROGRESS' ||
        normalizedGroup === 'STARTED' ||
        normalizedId.includes('progress')
      ? 'started'
      : normalizedGroup === 'TODO' ||
        normalizedGroup === 'UNSTARTED' ||
        normalizedId.includes('todo')
      ? 'unstarted'
      : normalizedGroup === 'CANCELLED' || normalizedId.includes('cancel')
      ? 'cancelled'
      : 'backlog';

  const viewBoxSize = 16;
  const center = viewBoxSize / 2;
  const radius = 6;
  const strokeWidth = 1.5;
  const circumference = 2 * Math.PI * radius;

  if (group === 'completed') {
    return (
      <svg
        viewBox="0 0 16 16"
        className={`shrink-0 ${className}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M8 15C11.866 15 15 11.866 15 8C15 4.13401 11.866 1 8 1C4.13401 1 1 4.13401 1 8C1 11.866 4.13401 15 8 15ZM11.3587 6.18828C11.6007 5.85214 11.5244 5.38343 11.1882 5.14141C10.8521 4.89938 10.3834 4.97568 10.1414 5.31183L7.03706 9.62335L5.25956 7.97751C4.95563 7.69609 4.4811 7.71434 4.19968 8.01828C3.91826 8.32221 3.93651 8.79673 4.24045 9.07815L6.64045 11.3004C6.79816 11.4464 7.01095 11.5178 7.22481 11.4963C7.43868 11.4749 7.63307 11.3627 7.75865 11.1883L11.3587 6.18828Z"
          fill="#46A758"
        />
      </svg>
    );
  }

  if (group === 'cancelled') {
    return (
      <svg
        viewBox="0 0 16 16"
        className={`shrink-0 ${className}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M8 15C11.866 15 15 11.866 15 8C15 4.13401 11.866 1 8 1C4.13401 1 1 4.13401 1 8C1 11.866 4.13401 15 8 15ZM11.1018 4.89826C11.3947 5.19115 11.3947 5.66603 11.1018 5.95892L9.06068 8.00002L11.1018 10.0411C11.3947 10.334 11.3947 10.8089 11.1018 11.1018C10.8089 11.3947 10.334 11.3947 10.0411 11.1018L8.00002 9.06068L5.95892 11.1018C5.66603 11.3947 5.19115 11.3947 4.89826 11.1018C4.60537 10.8089 4.60537 10.334 4.89826 10.0411L6.93936 8.00002L4.89826 5.95892C4.60537 5.66603 4.60537 5.19115 4.89826 4.89826C5.19115 4.60537 5.66603 4.60537 5.95892 4.89826L8.00002 6.93936L10.0411 4.89826C10.334 4.60537 10.8089 4.60537 11.1018 4.89826Z"
          fill="#9AA4BC"
        />
      </svg>
    );
  }

  if (group === 'started') {
    const color = '#F59E0B';
    const dashOffset = circumference * (1 - 50 / 100);
    return (
      <svg
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className={`shrink-0 ${className}`}
      >
        <DashedCircle center={center} radius={radius} color={color} percentage={50} />
        <circle
          cx={6}
          cy={6}
          r={3}
          strokeWidth={1.5}
          strokeLinecap="round"
          fill="none"
          transform="rotate(-90 8 6)"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - 100 / 100)}
          stroke={color}
        />
        <ProgressCircle
          center={center}
          radius={radius}
          color={color}
          strokeWidth={strokeWidth}
          circumference={circumference}
          dashOffset={dashOffset}
        />
      </svg>
    );
  }

  if (group === 'review') {
    const color = '#8B5CF6';
    const dashOffset = circumference * (1 - 75 / 100);
    return (
      <svg
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className={`shrink-0 ${className}`}
      >
        <DashedCircle center={center} radius={radius} color={color} percentage={75} />
        <circle
          cx={6}
          cy={6}
          r={3}
          strokeWidth={1.5}
          strokeLinecap="round"
          fill="none"
          transform="rotate(-90 8 6)"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - 100 / 100)}
          stroke={color}
        />
        <ProgressCircle
          center={center}
          radius={radius}
          color={color}
          strokeWidth={strokeWidth}
          circumference={circumference}
          dashOffset={dashOffset}
        />
      </svg>
    );
  }

  if (group === 'unstarted') {
    const color = '#3F76FF';
    return (
      <svg
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className={`shrink-0 ${className}`}
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
        />
      </svg>
    );
  }

  const backlogColor = '#60646C';
  return (
    <svg
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      className={`shrink-0 ${className}`}
    >
      <DashedCircle center={center} radius={radius} color={backlogColor} percentage={0} />
    </svg>
  );
}
