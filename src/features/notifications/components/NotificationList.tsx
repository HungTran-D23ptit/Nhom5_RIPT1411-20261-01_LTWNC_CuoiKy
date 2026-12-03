import { memo } from 'react';
import type { Notification } from '../types';
import { NotificationItem } from './NotificationItem';

export interface NotificationListProps {
  items: Notification[];
  onOpen: (item: Notification) => void;
  onMarkRead: (item: Notification) => void;
  disabled?: boolean;
}

function NotificationListImpl({ items, onOpen, onMarkRead, disabled }: NotificationListProps) {
  return (
    <ul className="space-y-2" aria-label="Danh sách thông báo">
      {items.map((item) => (
        <NotificationItem key={item.id} item={item} onOpen={onOpen} onMarkRead={onMarkRead} disabled={disabled} />
      ))}
    </ul>
  );
}

export const NotificationList = memo(NotificationListImpl);
