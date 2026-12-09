import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

export interface BoardRealtimeEvent {
  eventId: string;
  projectId: string;
  actorId: string;
  actorName?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  occurredAt: string;
}

interface UseBoardRealtimeOptions {
  projectId?: string | null;
  currentUserId?: string | null;
  enabled?: boolean;
  onRemoteChange?: (event: BoardRealtimeEvent) => void;
}

function resolveBoardSocketUrl(): string {
  const configured = import.meta.env.VITE_BOARD_WS_URL;
  if (configured) {
    return `${String(configured).replace(/\/+$/, '')}/board`;
  }
  return 'http://localhost:3002/board';
}

export function useBoardRealtime({
  projectId,
  currentUserId,
  enabled = true,
  onRemoteChange,
}: UseBoardRealtimeOptions) {
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const callbackRef = useRef(onRemoteChange);
  callbackRef.current = onRemoteChange;

  useEffect(() => {
    if (!projectId || !enabled || import.meta.env.MODE === 'test') {
      setRealtimeConnected(false);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    let latestEvent: BoardRealtimeEvent | null = null;
    const token =
      typeof window !== 'undefined'
        ? window.localStorage.getItem('authToken') || window.localStorage.getItem('token')
        : null;

    const socket: Socket = io(resolveBoardSocketUrl(), {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
      auth: token ? { token } : undefined,
    });

    const joinRoom = () => {
      setRealtimeConnected(true);
      socket.emit('board:join', { projectId });
    };

    const handleDisconnect = () => {
      setRealtimeConnected(false);
    };

    const handleBoardChanged = (event: BoardRealtimeEvent) => {
      if (!event || event.projectId !== projectId) return;
      if (currentUserId && event.actorId === currentUserId) return;
      latestEvent = event;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (latestEvent) {
          callbackRef.current?.(latestEvent);
          latestEvent = null;
        }
      }, 350);
    };

    socket.on('connect', joinRoom);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleDisconnect);
    socket.on('board:changed', handleBoardChanged);

    return () => {
      if (timer) clearTimeout(timer);
      socket.emit('board:leave', { projectId });
      socket.off('connect', joinRoom);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleDisconnect);
      socket.off('board:changed', handleBoardChanged);
      socket.disconnect();
      setRealtimeConnected(false);
    };
  }, [currentUserId, enabled, projectId]);

  return { realtimeConnected };
}

