import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useApiMutation } from 'src/features/shared/hooks/useApiMutation';
import { usePaginatedQuery } from 'src/features/shared/hooks/usePaginatedQuery';
import { getErrorMessage, getErrorStatus } from 'src/features/shared/types/api';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  openNotification,
} from '../api';
import { NotificationList } from '../components/NotificationList';
import { useUnreadCount } from '../hooks/useUnreadCount';
import type { MarkAllReadResponse, Notification, NotificationListParams, NotificationQuery } from '../types';
import { OPEN_ERROR_MESSAGES, deepLinkForNotification } from '../utils';

const PAGE_SIZE = 100;

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const unread = useUnreadCount();

  const query = useMemo<NotificationQuery>(() => (unreadOnly ? { unread: true } : {}), [unreadOnly]);
  const fetcher = useCallback(
    (params: NotificationListParams, signal: AbortSignal) => listNotifications(params, signal),
    [],
  );
  const list = usePaginatedQuery<Notification, NotificationQuery>(fetcher, {
    params: query,
    limit: PAGE_SIZE,
  });
  const previousUnreadRef = useRef(unread.unread);

  useEffect(() => {
    if (previousUnreadRef.current !== unread.unread) {
      previousUnreadRef.current = unread.unread;
      list.refetch();
    }
  }, [list, unread.unread]);

  useEffect(() => {
    if (!banner) return undefined;
    const timer = window.setTimeout(() => setBanner(null), 5000);
    return () => window.clearTimeout(timer);
  }, [banner]);

  const clearBanner = useCallback(() => setBanner(null), []);

  const markOne = useApiMutation((item: Notification) => markNotificationRead(item.id), {
    onSuccess: () => {
      list.refetch();
      unread.refetch();
    },
  });

  const markAll = useApiMutation<null, MarkAllReadResponse>(() => markAllNotificationsRead(), {
    onSuccess: () => {
      list.refetch();
      unread.setUnread(0);
      unread.refetch();
    },
  });

  const handleOpen = useCallback(
    async (item: Notification) => {
      clearBanner();
      setOpeningId(item.id);
      try {
        const result = await openNotification(item.id);
        unread.refetch();
        list.refetch();
        const opened = result.notification ?? item;
        const path = deepLinkForNotification(opened);
        const title = result.object?.title;
        const destination =
          path.includes('/kanban?task=') && title ? `${path}&title=${encodeURIComponent(title)}` : path;
        navigate(destination);
      } catch (error: unknown) {
        const status = getErrorStatus(error);
        const mapped = status !== null ? OPEN_ERROR_MESSAGES[status] : undefined;
        setBanner(mapped ?? getErrorMessage(error));
        if (status === 403 || status === 410 || status === 404) {
          list.refetch();
          unread.refetch();
        }
      } finally {
        setOpeningId(null);
      }
    },
    [clearBanner, list, navigate, unread],
  );

  const busy = markOne.isPending || markAll.isPending || openingId !== null;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Thông báo</h1>
          <p className="text-xs text-slate-500">
            {unread.unread > 0 ? `${unread.unread} thông báo chưa đọc` : 'Không có thông báo chưa đọc'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />
            Chỉ chưa đọc
          </label>
          <button
            type="button"
            disabled={busy || unread.unread === 0}
            onClick={() => markAll.mutate(null)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-200"
          >
            Đánh dấu tất cả đã đọc
          </button>
        </div>
      </header>

      {banner && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <span>{banner}</span>
          <button type="button" onClick={clearBanner} className="text-xs font-medium underline">
            Đóng
          </button>
        </div>
      )}

      {list.error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {list.error}
          <button type="button" onClick={list.refetch} className="rounded-md border border-rose-300 px-2 py-1 text-xs font-medium">
            Thử lại
          </button>
        </div>
      ) : list.isLoading && list.items.length === 0 ? (
        <div className="space-y-2" aria-busy="true" aria-label="Đang tải thông báo">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      ) : list.isEmpty ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
          {unreadOnly ? 'Không còn thông báo chưa đọc.' : 'Bạn chưa có thông báo nào.'}
        </div>
      ) : (
        <div className={list.isLoading ? 'opacity-60' : undefined}>
          <NotificationList
            items={list.items}
            onOpen={handleOpen}
            onMarkRead={(item) => markOne.mutate(item)}
            disabled={busy}
          />
        </div>
      )}

    </div>
  );
}
