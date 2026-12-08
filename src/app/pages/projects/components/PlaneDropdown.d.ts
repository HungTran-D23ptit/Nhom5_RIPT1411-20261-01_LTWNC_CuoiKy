import type { ReactNode } from 'react';

export interface PlaneDropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  icon?: ReactNode;
}

export interface PlaneDropdownFooterAction {
  label: string;
  onClick: () => void;
}

export interface PlaneDropdownProps {
  labelPrefix?: string;
  value?: string;
  onChange: (value: string) => void;
  options: PlaneDropdownOption[];
  searchPlaceholder?: string;
  placeholder?: string;
  footerAction?: PlaneDropdownFooterAction;
  className?: string;
  triggerClassName?: string;
  dropdownWidth?: string;
  align?: 'left' | 'right';
  position?: 'top' | 'bottom';
  variant?: 'pill' | 'select' | 'ghost';
  showSearch?: boolean;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  customTrigger?: (selectedItem: PlaneDropdownOption | null | undefined, isOpen: boolean) => ReactNode;
}

export function PlaneDropdown(props: PlaneDropdownProps): ReactNode;
