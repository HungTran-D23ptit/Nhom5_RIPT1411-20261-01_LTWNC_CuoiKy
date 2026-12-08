import { useState, useRef, useEffect } from 'react';

export function PlaneDropdown({
  labelPrefix,
  value,
  onChange,
  options = [],
  searchPlaceholder = 'Tìm theo tên hoặc mã...',
  placeholder,
  footerAction,
  className = '',
  triggerClassName = '',
  dropdownWidth = 'w-72',
  align = 'left',
  position = 'bottom',
  variant = 'pill',
  showSearch = true,
  disabled = false,
  id,
  ariaLabel,
  customTrigger,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  const matchedItem = options.find((opt) => opt.value === value);
  const selectedItem = matchedItem || (placeholder ? null : options[0]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setHighlightedIndex(0);
      if (showSearch) {
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    } else {
      setSearchTerm('');
    }
  }, [isOpen, showSearch]);

  useEffect(() => {
    if (disabled && isOpen) {
      setIsOpen(false);
    }
  }, [disabled, isOpen]);

  const filteredOptions = options.filter((opt) => {
    if (!searchTerm.trim()) return true;
    const query = searchTerm.toLowerCase();
    const matchLabel = String(opt.label || '').toLowerCase().includes(query);
    const matchSublabel = String(opt.sublabel || '').toLowerCase().includes(query);
    const matchBadge = String(opt.badge || '').toLowerCase().includes(query);
    return matchLabel || matchSublabel || matchBadge;
  });

  const handleToggle = () => {
    if (disabled) return;
    setIsOpen((prev) => !prev);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % Math.max(1, filteredOptions.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredOptions.length) % Math.max(1, filteredOptions.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target && !target.disabled) {
        onChange?.(target.value);
        setIsOpen(false);
      }
    }
  };

  const getTriggerClasses = () => {
    const disabledStyle = disabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer';

    if (variant === 'select') {
      return `flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${disabledStyle} ${
        isOpen
          ? 'border-[#3f76ff] bg-[#eff6ff] text-[#2563eb] ring-2 ring-[#3f76ff]/20 dark:bg-[#1e293b] dark:border-[#3f76ff] dark:text-[#3f76ff]'
          : 'border-[#e2e8f0] bg-white text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc] dark:hover:bg-[#1e293b]'
      } ${triggerClassName}`;
    }

    if (variant === 'ghost') {
      return `flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#475569] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] transition-colors whitespace-nowrap shrink-0 ${disabledStyle} ${
        isOpen ? 'bg-[#f1f5f9] text-[#0f172a] dark:bg-[#1e293b] dark:text-white' : ''
      } ${triggerClassName}`;
    }

    return `flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${disabledStyle} ${
      isOpen
        ? 'border-[#3f76ff] bg-[#eff6ff] text-[#2563eb] ring-2 ring-[#3f76ff]/20 dark:bg-[#1e293b] dark:border-[#3f76ff] dark:text-[#3f76ff]'
        : 'border-[#e2e8f0] bg-white text-[#0f172a] hover:border-[#cbd5e1] hover:bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc] dark:hover:bg-[#1e293b]'
    } ${triggerClassName}`;
  };

  const isSelectVariant = variant === 'select';
  const menuPositionClass = position === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5';

  return (
    <div
      ref={dropdownRef}
      onKeyDown={handleKeyDown}
      className={`relative ${isSelectVariant ? 'block' : 'inline-block'} shrink-0 ${className}`}
    >
      {customTrigger ? (
        <div
          onClick={handleToggle}
          className={disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        >
          {customTrigger(selectedItem, isOpen)}
        </div>
      ) : (
        <button
          type="button"
          id={id}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={handleToggle}
          className={getTriggerClasses()}
        >
          <div className={`flex items-center gap-1.5 min-w-0 ${isSelectVariant ? 'flex-1 text-left' : 'shrink-0'}`}>
            {labelPrefix && (
              <span className="font-normal text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap shrink-0">
                {labelPrefix}
              </span>
            )}

            {selectedItem?.icon && (
              <span className="shrink-0 flex items-center justify-center">
                {selectedItem.icon}
              </span>
            )}

            <span
              className={`truncate whitespace-nowrap ${
                isSelectVariant ? 'flex-1 text-left' : 'max-w-[130px]'
              } ${!selectedItem ? 'text-[#94a3b8]' : ''}`}
            >
              {selectedItem?.label || placeholder || 'Chọn...'}
            </span>

            {selectedItem?.badge && (
              <span className="rounded bg-[#f1f5f9] px-1 py-0.2 font-mono text-[9px] font-semibold uppercase text-[#64748b] dark:bg-[#1e293b] dark:text-[#94a3b8] shrink-0">
                {selectedItem.badge}
              </span>
            )}
          </div>

          <svg
            className={`h-3.5 w-3.5 text-[#64748b] transition-transform dark:text-[#94a3b8] shrink-0 ${
              isOpen ? 'rotate-180' : ''
            }`}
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
      )}

      {isOpen && (
        <div
          className={`absolute ${menuPositionClass} ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${dropdownWidth} z-50 rounded-2xl border border-[#e2e8f0] bg-white p-2 shadow-2xl dark:border-[#1e293b] dark:bg-[#0c111d] ring-1 ring-black/5 animate-fade-in`}
        >
          {showSearch && (
            <div className="relative mb-2 px-1">
              <svg
                className="pointer-events-none absolute left-3.5 top-2.5 h-3.5 w-3.5 text-[#94a3b8]"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                  clipRule="evenodd"
                />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] py-1.5 pl-8 pr-7 text-xs text-[#0f172a] placeholder-[#94a3b8] focus:border-[#3f76ff] focus:outline-hidden dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-2 text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
                >
                  <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              )}
            </div>
          )}

          <div role="listbox" className="max-h-64 overflow-y-auto space-y-0.5 px-0.5">
            {filteredOptions.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              const isOptDisabled = Boolean(opt.disabled);

              return (
                <div
                  key={String(opt.value)}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => {
                    if (!isOptDisabled) setHighlightedIndex(idx);
                  }}
                  onClick={() => {
                    if (isOptDisabled) return;
                    onChange?.(opt.value);
                    setIsOpen(false);
                    setSearchTerm('');
                  }}
                  className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 transition-colors ${
                    isOptDisabled
                      ? 'opacity-45 cursor-not-allowed text-[#94a3b8]'
                      : isSelected
                      ? 'cursor-pointer bg-[#eff6ff] text-[#2563eb] font-semibold dark:bg-[#1e293b] dark:text-[#3f76ff]'
                      : isHighlighted
                      ? 'cursor-pointer bg-[#f8fafc] text-[#0f172a] dark:text-white dark:bg-[#131b2e]'
                      : 'cursor-pointer text-[#0f172a] dark:text-[#cbd5e1]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {opt.icon && (
                      <span className="shrink-0 flex items-center justify-center">
                        {opt.icon}
                      </span>
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs leading-tight truncate">
                        {opt.label}
                      </span>
                      {opt.sublabel && (
                        <span className="text-[10px] text-[#94a3b8] leading-tight truncate mt-0.5">
                          {opt.sublabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {opt.badge && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                          isSelected
                            ? 'bg-[#dbeafe] text-[#1d4ed8] dark:bg-[#1e3a8a] dark:text-[#93c5fd]'
                            : 'bg-[#f1f5f9] text-[#64748b] dark:bg-[#1e293b] dark:text-[#94a3b8]'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}

                    {isSelected && (
                      <svg
                        className="h-4 w-4 text-[#2563eb] dark:text-[#3f76ff]"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredOptions.length === 0 && (
              <div className="py-6 text-center text-xs text-[#94a3b8]">
                Không tìm thấy kết quả phù hợp
              </div>
            )}
          </div>

          {footerAction && (
            <div className="mt-1.5 border-t border-[#f1f5f9] pt-1.5 dark:border-[#1e293b]">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  footerAction.onClick?.();
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#131b2e] dark:hover:text-white cursor-pointer transition-colors"
              >
                <span>{footerAction.label}</span>
                <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M12.293 5.293a1 1 0 011.414 0l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-2.293-2.293a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
