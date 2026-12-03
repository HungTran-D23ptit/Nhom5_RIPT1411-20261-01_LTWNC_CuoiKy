import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** `drawer` slides from the right on desktop and is full-screen on mobile. */
  variant?: 'dialog' | 'drawer';
  size?: 'md' | 'lg';
}

export function Modal({ open, onClose, title, children, footer, variant = 'dialog', size = 'md' }: ModalProps) {
  const isDrawer = variant === 'drawer';
  const width = size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg';
  return (
    <Dialog open={open} onClose={onClose} className="relative z-[100]">
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]" aria-hidden="true" />
      <div className={`fixed inset-0 flex ${isDrawer ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-4'}`}>
        <DialogPanel
          className={`flex w-full flex-col bg-white shadow-xl dark:bg-[#0f172a] ${width} ${
            isDrawer ? 'h-full' : 'max-h-[92vh] rounded-t-xl sm:rounded-xl'
          }`}
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <DialogTitle as="div" className="min-w-0 text-sm font-semibold text-slate-800 dark:text-slate-100">
              {title}
            </DialogTitle>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
          {footer && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-4 py-3 dark:border-slate-800">
              {footer}
            </div>
          )}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
