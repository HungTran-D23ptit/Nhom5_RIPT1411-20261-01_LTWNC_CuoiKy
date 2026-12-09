import { Fragment } from 'react';
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from '@headlessui/react';
import {
  ExclamationTriangleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

const TONE_STYLES = {
  danger: {
    iconWrap: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
    confirmBtn: 'bg-rose-600 hover:bg-rose-700 text-white',
  },
  warning: {
    iconWrap: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    confirmBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  primary: {
    iconWrap: 'bg-[#eff6ff] text-[#3f76ff] dark:bg-[#3f76ff]/15 dark:text-[#60a5fa]',
    confirmBtn: 'bg-[#3f76ff] hover:bg-[#2b64f3] text-white',
  },
};

export function PlaneConfirmModal({
  open,
  title = 'Xác nhận thao tác',
  description,
  confirmText = 'Xác nhận',
  cancelText = 'Hủy',
  tone = 'danger',
  loading = false,
  onConfirm,
  onClose,
}) {
  const styles = TONE_STYLES[tone] || TONE_STYLES.danger;

  const handleClose = () => {
    if (loading) return;
    onClose?.();
  };

  return (
    <Transition appear show={Boolean(open)} as={Fragment}>
      <Dialog as="div" className="relative z-[120]" onClose={handleClose}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-150"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]" />
        </TransitionChild>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <TransitionChild
              as={Fragment}
              enter="ease-out duration-150"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-100"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <DialogPanel className="w-full max-w-md rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xl dark:border-[#1e293b] dark:bg-[#0f172a]">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${styles.iconWrap}`}
                  >
                    <ExclamationTriangleIcon className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <DialogTitle className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                        {title}
                      </DialogTitle>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleClose}
                        aria-label="Đóng"
                        className="rounded-lg p-1 text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#0f172a] dark:hover:bg-[#1e293b] dark:hover:text-white disabled:opacity-40 cursor-pointer"
                      >
                        <XMarkIcon className="h-4 w-4" />
                      </button>
                    </div>
                    {description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-[#94a3b8]">
                        {description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleClose}
                    className="h-8.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 text-xs font-semibold text-[#475569] hover:bg-[#f8fafc] disabled:opacity-50 dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#cbd5e1] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                  >
                    {cancelText}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={onConfirm}
                    className={`h-8.5 rounded-xl px-4 text-xs font-semibold shadow-2xs disabled:opacity-60 cursor-pointer transition-colors ${styles.confirmBtn}`}
                  >
                    {loading ? 'Đang xử lý...' : confirmText}
                  </button>
                </div>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}

export default PlaneConfirmModal;

