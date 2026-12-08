import { useState, useRef, useEffect, useMemo } from 'react';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const MONTHS = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
];
const SHORT_MONTHS = [
  'Thg 1',
  'Thg 2',
  'Thg 3',
  'Thg 4',
  'Thg 5',
  'Thg 6',
  'Thg 7',
  'Thg 8',
  'Thg 9',
  'Thg 10',
  'Thg 11',
  'Thg 12',
];

function pad2(num) {
  return String(num).padStart(2, '0');
}

function parseDateValue(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hours = match[4] !== undefined ? Number(match[4]) : 0;
  const minutes = match[5] !== undefined ? Number(match[5]) : 0;
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day, hours, minutes };
}

function toDateKey(year, month, day) {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

function formatIsoValue(year, month, day, hours, minutes, enableTime) {
  const datePart = toDateKey(year, month, day);
  if (!enableTime) return datePart;
  return `${datePart}T${pad2(hours)}:${pad2(minutes)}`;
}

function formatDisplay(parsed, enableTime) {
  if (!parsed) return '';
  const dateStr = `${pad2(parsed.day)}/${pad2(parsed.month + 1)}/${parsed.year}`;
  if (!enableTime) return dateStr;
  return `${dateStr} ${pad2(parsed.hours)}:${pad2(parsed.minutes)}`;
}

function getTodayParts() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
    hours: now.getHours(),
    minutes: now.getMinutes(),
  };
}

function buildCalendarDays(viewYear, viewMonth) {
  const firstDay = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
  const cells = [];

  for (let i = startOffset - 1; i >= 0; i -= 1) {
    const prevDate = new Date(viewYear, viewMonth - 1, daysInPrevMonth - i);
    cells.push({
      year: prevDate.getFullYear(),
      month: prevDate.getMonth(),
      day: prevDate.getDate(),
      inCurrentMonth: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({
      year: viewYear,
      month: viewMonth,
      day: d,
      inCurrentMonth: true,
    });
  }

  let nextDay = 1;
  while (cells.length < 42) {
    const nextDate = new Date(viewYear, viewMonth + 1, nextDay);
    cells.push({
      year: nextDate.getFullYear(),
      month: nextDate.getMonth(),
      day: nextDate.getDate(),
      inCurrentMonth: false,
    });
    nextDay += 1;
  }

  return cells;
}

export function PlaneDatePicker({
  value = '',
  onChange,
  enableTime = false,
  placeholder,
  min,
  max,
  disabled = false,
  clearable = true,
  id,
  ariaLabel,
  align = 'left',
  position = 'bottom',
  className = '',
  triggerClassName = '',
}) {
  const parsed = useMemo(() => parseDateValue(value), [value]);
  const parsedMin = useMemo(() => parseDateValue(min), [min]);
  const parsedMax = useMemo(() => parseDateValue(max), [max]);
  const today = useMemo(() => getTodayParts(), []);
  const todayKey = toDateKey(today.year, today.month, today.day);
  const minDateKey = parsedMin ? toDateKey(parsedMin.year, parsedMin.month, parsedMin.day) : null;
  const maxDateKey = parsedMax ? toDateKey(parsedMax.year, parsedMax.month, parsedMax.day) : null;

  const [isOpen, setIsOpen] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => parsed?.year ?? today.year);
  const [viewMonth, setViewMonth] = useState(() => parsed?.month ?? today.month);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setMonthPickerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (disabled && isOpen) {
      setIsOpen(false);
      setMonthPickerOpen(false);
    }
  }, [disabled, isOpen]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      const anchor = parsed || parsedMin || today;
      setViewYear(anchor.year);
      setViewMonth(anchor.month);
      setMonthPickerOpen(false);
    }
    setIsOpen((prev) => !prev);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      setIsOpen(false);
      setMonthPickerOpen(false);
    }
  };

  const isDateDisabled = (year, month, day) => {
    const key = toDateKey(year, month, day);
    if (minDateKey && key < minDateKey) return true;
    if (maxDateKey && key > maxDateKey) return true;
    return false;
  };

  const clampDateTime = (year, month, day, hours, minutes) => {
    let nextH = Math.max(0, Math.min(23, hours));
    let nextM = Math.max(0, Math.min(59, minutes));
    const key = toDateKey(year, month, day);
    if (enableTime && parsedMin && key === minDateKey) {
      if (nextH < parsedMin.hours || (nextH === parsedMin.hours && nextM < parsedMin.minutes)) {
        nextH = parsedMin.hours;
        nextM = parsedMin.minutes;
      }
    }
    if (enableTime && parsedMax && key === maxDateKey) {
      if (nextH > parsedMax.hours || (nextH === parsedMax.hours && nextM > parsedMax.minutes)) {
        nextH = parsedMax.hours;
        nextM = parsedMax.minutes;
      }
    }
    return { hours: nextH, minutes: nextM };
  };

  const handleSelectDay = (cell) => {
    if (isDateDisabled(cell.year, cell.month, cell.day)) return;
    const baseHours = parsed ? parsed.hours : today.hours;
    const baseMinutes = parsed ? parsed.minutes : today.minutes;
    const clamped = clampDateTime(cell.year, cell.month, cell.day, baseHours, baseMinutes);
    onChange?.(formatIsoValue(cell.year, cell.month, cell.day, clamped.hours, clamped.minutes, enableTime));
    if (!enableTime) {
      setIsOpen(false);
      setMonthPickerOpen(false);
    }
  };

  const handleTimeChange = (nextHours, nextMinutes) => {
    const target = parsed || today;
    const clamped = clampDateTime(target.year, target.month, target.day, nextHours, nextMinutes);
    onChange?.(formatIsoValue(target.year, target.month, target.day, clamped.hours, clamped.minutes, true));
  };

  const handleSelectToday = () => {
    const now = getTodayParts();
    if (isDateDisabled(now.year, now.month, now.day)) return;
    const clamped = clampDateTime(now.year, now.month, now.day, now.hours, now.minutes);
    onChange?.(formatIsoValue(now.year, now.month, now.day, clamped.hours, clamped.minutes, enableTime));
    setViewYear(now.year);
    setViewMonth(now.month);
    if (!enableTime) {
      setIsOpen(false);
      setMonthPickerOpen(false);
    }
  };

  const handleClear = (e) => {
    if (e) e.stopPropagation();
    if (disabled) return;
    onChange?.('');
    setIsOpen(false);
    setMonthPickerOpen(false);
  };

  const handlePrevMonth = () => {
    if (monthPickerOpen) {
      setViewYear((y) => y - 1);
      return;
    }
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (monthPickerOpen) {
      setViewYear((y) => y + 1);
      return;
    }
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const calendarDays = useMemo(() => buildCalendarDays(viewYear, viewMonth), [viewYear, viewMonth]);
  const selectedKey = parsed ? toDateKey(parsed.year, parsed.month, parsed.day) : null;
  const displayText = formatDisplay(parsed, enableTime);
  const resolvedPlaceholder = placeholder || (enableTime ? 'dd/mm/yyyy HH:mm' : 'dd/mm/yyyy');
  const menuPositionClass = position === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5';
  const todayDisabled = isDateDisabled(today.year, today.month, today.day);
  const activeHours = parsed ? parsed.hours : today.hours;
  const activeMinutes = parsed ? parsed.minutes : today.minutes;

  return (
    <div
      ref={containerRef}
      onKeyDown={handleKeyDown}
      className={`relative block shrink-0 ${className}`}
    >
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={handleToggle}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
          disabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer'
        } ${
          isOpen
            ? 'border-[#3f76ff] bg-[#eff6ff] text-[#2563eb] ring-2 ring-[#3f76ff]/20 dark:bg-[#1e293b] dark:border-[#3f76ff] dark:text-[#3f76ff]'
            : 'border-[#e2e8f0] bg-white text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc] dark:hover:bg-[#1e293b]'
        } ${triggerClassName}`}
      >
        <span className={`truncate text-left ${!displayText ? 'text-[#94a3b8] font-normal' : ''}`}>
          {displayText || resolvedPlaceholder}
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {displayText && clearable && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Xóa ngày"
              onClick={handleClear}
              className="rounded p-0.5 text-[#94a3b8] hover:bg-[#e2e8f0]/60 hover:text-[#0f172a] dark:hover:bg-[#334155] dark:hover:text-white"
            >
              <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </span>
          )}
          <svg
            className="h-3.5 w-3.5 text-[#64748b] dark:text-[#94a3b8]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <rect x="3" y="4" width="18" height="18" rx="3" />
            <path d="M16 2v4M8 2v4M3 10h18" strokeLinecap="round" />
          </svg>
        </span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={ariaLabel || 'Chọn ngày'}
          className={`absolute ${menuPositionClass} ${
            align === 'right' ? 'right-0' : 'left-0'
          } w-[276px] z-50 rounded-2xl border border-[#e2e8f0] bg-white p-3 shadow-2xl dark:border-[#1e293b] dark:bg-[#0c111d] ring-1 ring-black/5 animate-fade-in`}
        >
          <div className="mb-2.5 flex items-center justify-between gap-1">
            <button
              type="button"
              aria-label={monthPickerOpen ? 'Năm trước' : 'Tháng trước'}
              onClick={handlePrevMonth}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => setMonthPickerOpen((prev) => !prev)}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#0f172a] hover:bg-[#f1f5f9] dark:text-[#f8fafc] dark:hover:bg-[#1e293b] cursor-pointer"
            >
              <span>{monthPickerOpen ? `Năm ${viewYear}` : `${MONTHS[viewMonth]}, ${viewYear}`}</span>
              <svg
                className={`h-3.5 w-3.5 text-[#64748b] transition-transform ${monthPickerOpen ? 'rotate-180' : ''}`}
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            <button
              type="button"
              aria-label={monthPickerOpen ? 'Năm sau' : 'Tháng sau'}
              onClick={handleNextMonth}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>

          {monthPickerOpen ? (
            <div className="grid grid-cols-3 gap-1.5 py-1">
              {SHORT_MONTHS.map((label, mIdx) => {
                const isCurrentMonth = mIdx === viewMonth;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setViewMonth(mIdx);
                      setMonthPickerOpen(false);
                    }}
                    className={`rounded-xl py-2 text-xs font-medium transition-colors cursor-pointer ${
                      isCurrentMonth
                        ? 'bg-[#3f76ff] text-white font-semibold'
                        : 'text-[#0f172a] hover:bg-[#f1f5f9] dark:text-[#cbd5e1] dark:hover:bg-[#1e293b]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="mb-1 grid grid-cols-7 text-center">
                {WEEKDAYS.map((dayName) => (
                  <span
                    key={dayName}
                    className="py-1 text-[10px] font-semibold uppercase text-[#94a3b8]"
                  >
                    {dayName}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {calendarDays.map((cell) => {
                  const key = toDateKey(cell.year, cell.month, cell.day);
                  const isSelected = key === selectedKey;
                  const isToday = key === todayKey;
                  const cellDisabled = isDateDisabled(cell.year, cell.month, cell.day);

                  return (
                    <button
                      key={key}
                      type="button"
                      aria-label={key}
                      disabled={cellDisabled}
                      onClick={() => handleSelectDay(cell)}
                      className={`flex h-8 w-full items-center justify-center rounded-xl text-xs transition-colors ${
                        cellDisabled
                          ? 'cursor-not-allowed text-[#cbd5e1] dark:text-[#334155]'
                          : isSelected
                          ? 'cursor-pointer bg-[#3f76ff] font-semibold text-white shadow-sm'
                          : isToday
                          ? 'cursor-pointer font-semibold text-[#3f76ff] ring-1 ring-[#3f76ff]/50 hover:bg-[#eff6ff] dark:hover:bg-[#1e293b]'
                          : cell.inCurrentMonth
                          ? 'cursor-pointer text-[#0f172a] hover:bg-[#f1f5f9] dark:text-[#e2e8f0] dark:hover:bg-[#1e293b]'
                          : 'cursor-pointer text-[#94a3b8]/70 hover:bg-[#f8fafc] dark:text-[#64748b] dark:hover:bg-[#131b2e]'
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {enableTime && (
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#f1f5f9] pt-2.5 dark:border-[#1e293b]">
              <span className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8]">Giờ</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Giảm giờ"
                  onClick={() => handleTimeChange((activeHours + 23) % 24, activeMinutes)}
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#e2e8f0] text-xs text-[#475569] hover:bg-[#f1f5f9] dark:border-[#1e293b] dark:text-[#cbd5e1] dark:hover:bg-[#1e293b] cursor-pointer"
                >
                  −
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Giờ"
                  value={pad2(activeHours)}
                  onChange={(e) => {
                    const num = Number(e.target.value.replace(/\D/g, ''));
                    if (!Number.isNaN(num)) handleTimeChange(Math.min(23, num), activeMinutes);
                  }}
                  className="h-6 w-9 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] text-center text-xs font-semibold text-[#0f172a] focus:border-[#3f76ff] focus:outline-hidden dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc]"
                />
                <button
                  type="button"
                  aria-label="Tăng giờ"
                  onClick={() => handleTimeChange((activeHours + 1) % 24, activeMinutes)}
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#e2e8f0] text-xs text-[#475569] hover:bg-[#f1f5f9] dark:border-[#1e293b] dark:text-[#cbd5e1] dark:hover:bg-[#1e293b] cursor-pointer"
                >
                  +
                </button>

                <span className="px-0.5 text-xs font-bold text-[#64748b]">:</span>

                <button
                  type="button"
                  aria-label="Giảm phút"
                  onClick={() => handleTimeChange(activeHours, (activeMinutes + 55) % 60)}
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#e2e8f0] text-xs text-[#475569] hover:bg-[#f1f5f9] dark:border-[#1e293b] dark:text-[#cbd5e1] dark:hover:bg-[#1e293b] cursor-pointer"
                >
                  −
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Phút"
                  value={pad2(activeMinutes)}
                  onChange={(e) => {
                    const num = Number(e.target.value.replace(/\D/g, ''));
                    if (!Number.isNaN(num)) handleTimeChange(activeHours, Math.min(59, num));
                  }}
                  className="h-6 w-9 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] text-center text-xs font-semibold text-[#0f172a] focus:border-[#3f76ff] focus:outline-hidden dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc]"
                />
                <button
                  type="button"
                  aria-label="Tăng phút"
                  onClick={() => handleTimeChange(activeHours, (activeMinutes + 5) % 60)}
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#e2e8f0] text-xs text-[#475569] hover:bg-[#f1f5f9] dark:border-[#1e293b] dark:text-[#cbd5e1] dark:hover:bg-[#1e293b] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-between border-t border-[#f1f5f9] pt-2 dark:border-[#1e293b]">
            {clearable ? (
              <button
                type="button"
                onClick={handleClear}
                className="rounded-lg px-2 py-1 text-xs font-medium text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white cursor-pointer"
              >
                Xóa
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={todayDisabled}
                onClick={handleSelectToday}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#3f76ff] hover:bg-[#eff6ff] disabled:opacity-40 disabled:cursor-not-allowed dark:hover:bg-[#1e293b] cursor-pointer"
              >
                Hôm nay
              </button>
              {enableTime && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setMonthPickerOpen(false);
                  }}
                  className="rounded-lg bg-[#3f76ff] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#2b64f3] cursor-pointer"
                >
                  Xong
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PlaneDatePicker;

