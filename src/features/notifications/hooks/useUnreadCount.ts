import { useCallback, useEffect, useRef, useState } from 'react';
import { getUnreadCount } from '../api';
import type { NotificationScope } from '../types';

const DEFAULT_POLL_MS = 30_000;

export interface UseUnreadCountOptions {
  scope?: NotificationScope;
  pollMs?: number;
  enabled?: boolean;
}

export interface UnreadCountState {
  unread: number;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
  /** Optimistically set the badge after mark-read / mark-all. */
  setUnread: (value: number | ((prev: number) => number)) => void;
}

/** Polls `GET /api/notifications/unread-count` (~30s) for the sidebar badge. */
export function useUnreadCount({
  scope = {},
  pollMs = DEFAULT_POLL_MS,
  enabled = true,
}: UseUnreadCountOptions = {}): UnreadCountState {
  const [unread, setUnread] = useState(0);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const scopeKey = JSON.stringify(scope);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return undefined;
    }
    let cancelled = false;
    const load = () => {
      const controller = new AbortController();
      setIsLoading(true);
      getUnreadCount(scopeRef.current, controller.signal)
        .then((result) => {
          if (cancelled) return;
          setUnread(result.unread);
          setError(null);
        })
        .catch(() => {
          if (!cancelled) setError('Không tải được số thông báo chưa đọc');
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
      return controller;
    };

    let controller = load();
    const timer = window.setInterval(() => {
      controller.abort();
      controller = load();
    }, pollMs);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [enabled, pollMs, scopeKey, reloadKey]);

  const refetch = useCallback(() => setReloadKey((key) => key + 1), []);

  return { unread, isLoading, error, refetch, setUnread };
}
