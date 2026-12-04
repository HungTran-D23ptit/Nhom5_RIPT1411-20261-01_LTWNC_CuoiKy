import {
  CheckBadgeIcon,
  CheckCircleIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  DocumentCheckIcon,
  ExclamationTriangleIcon,
  LockOpenIcon,
  UserPlusIcon,
  BellIcon,
} from '@heroicons/react/24/outline';
import { memo } from 'react';
import type { Notification } from '../types';
import { businessClass, businessLabel, deepLinkForNotification, formatDateTime, iconKindForType } from '../utils';

export interface NotificationItemProps {
  item: Notification;
  onOpen: (item: Notification) => void;
  onMarkRead: (item: Notification) => void;
  disabled?: boolean;
}

function Icon({ type }: { type: string }) {
  const kind = iconKindForType(type);
  const className = 'h-4 w-4 shrink-0';
  switch (kind) {
    case 'evidence':
      return <DocumentCheckIcon className={className} aria-hidden />;
    case 'result':
      return <CheckBadgeIcon className={className} aria-hidden />;
    case 'unlock':
      return <LockOpenIcon className={className} aria-hidden />;
    case 'assign':
      return <UserPlusIcon className={className} aria-hidden />;
    case 'comment':
      return <ChatBubbleLeftRightIcon className={className} aria-hidden />;
    case 'deadline':
      return <ClockIcon className={className} aria-hidden />;
    case 'extension':
      return <CheckCircleIcon className={className} aria-hidden />;
    case 'blocker':
      return <ExclamationTriangleIcon className={className} aria-hidden />;
    default:
      return <BellIcon className={className} aria-hidden />;
  }
}

function NotificationItemImpl({ item, onOpen, onMarkRead, disabled = false }: NotificationItemProps) {
  const href = deepLinkForNotification(item);

  return (
    <li
      className={`rounded-lg border p-3 transition-colors ${
        item.isRead
          ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-transparent'
          : 'border-indigo-200 bg-indigo-50/40 dark:border-indigo-500/30 dark:bg-indigo-500/5'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-full ${
            item.isRead ? 'bg-slate-100 text-slate-500 dark:bg-slate-800' : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300'
          }`}
        >
          <Icon type={item.type} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onOpen(item)}
              className="text-left text-sm font-semibold text-slate-800 hover:text-indigo-600 disabled:cursor-wait dark:text-slate-100"
              title={href}
            >
              {item.title}
            </button>
            <time className="shrink-0 text-[11px] text-slate-400" dateTime={item.createdAt}>
              {formatDateTime(item.createdAt)}
            </time>
          </div>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            <span className={`font-medium ${businessClass(item.type)}`}>{businessLabel(item.type)}</span>
            {item.body ? <span>{` · ${item.body}`}</span> : null}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
            {!item.isRead && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onMarkRead(item)}
                className="font-medium text-indigo-600 hover:underline disabled:cursor-wait dark:text-indigo-300"
              >
                Đánh dấu đã đọc
              </button>
            )}
            <button
              type="button"
              disabled={disabled}
              onClick={() => onOpen(item)}
              className="font-medium text-slate-600 hover:text-indigo-600 disabled:cursor-wait dark:text-slate-300"
            >
              Mở
            </button>
          </div>
        </div>
        {!item.isRead && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-500" aria-label="Chưa đọc" />}
      </div>
    </li>
  );
}

export const NotificationItem = memo(NotificationItemImpl);
