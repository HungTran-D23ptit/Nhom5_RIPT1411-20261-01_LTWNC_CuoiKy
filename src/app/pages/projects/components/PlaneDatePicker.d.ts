import type { ReactNode } from 'react';

export interface PlaneDatePickerProps {
  value?: string;
  onChange: (value: string) => void;
  enableTime?: boolean;
  placeholder?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  clearable?: boolean;
  id?: string;
  ariaLabel?: string;
  align?: 'left' | 'right';
  position?: 'top' | 'bottom';
  className?: string;
  triggerClassName?: string;
}

export function PlaneDatePicker(props: PlaneDatePickerProps): ReactNode;
export default PlaneDatePicker;

