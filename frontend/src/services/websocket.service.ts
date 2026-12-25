import type { WsServerEvent } from '@krikbuzz/shared';
import { getStoredToken, WS_BASE_URL } from './api';

export type WsConnectionStatus = 'connected' | 'reconnecting' | 'offline';

const SEQ_KEY_PREFIX = 'krikbuzz_last_seq_';

export function getLastSeq(matchId: string): number {
  try {
    const val = Number.parseInt(localStorage.getItem(SEQ_KEY_PREFIX + matchId) || '0', 10);
    return Number.isFinite(val) && val >= 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function setLastSeq(matchId: string, seq: number): void {
  try {
    const current = getLastSeq(matchId);
    if (seq > current) {
      localStorage.setItem(SEQ_KEY_PREFIX + matchId, String(seq));
    }
  } catch {
    // ignore
  }
}

export interface MatchWsHandlers {
  onEvent: (event: WsServerEvent) => void;
  onStatusChange: (status: WsConnectionStatus) => void;
}

/**
 * Managed native WebSocket client with:
 * - exponential backoff + jitter reconnect
 * - persistent lastSeq replay query parameter
 * - client-side ball deduplication
 * - heartbeat ping
 */
export function connectMatchSocket(matchId: string, handlers: MatchWsHandlers): () => void {
  let ws: WebSocket | null = null;
  let closedByCaller = false;
  let retryAttempt = 0;
  let reconnectTimer: number | null = null;
  let pingTimer: number | null = null;
  let seenLastSeq = getLastSeq(matchId);

  const scheduleReconnect = () => {
    if (closedByCaller) return;
    if (!navigator.onLine) {
      handlers.onStatusChange('offline');
      return;
    }
    handlers.onStatusChange('reconnecting');
    const base = Math.min(15_000, 500 * Math.pow(1.8, retryAttempt));
    const jitter = Math.random() * 400;
    retryAttempt += 1;
    reconnectTimer = window.setTimeout(open, base + jitter);
  };

  const open = () => {
    if (closedByCaller) return;
    if (!navigator.onLine) {
      handlers.onStatusChange('offline');
      return;
    }

    const url = new URL(WS_BASE_URL);
    url.searchParams.set('matchId', matchId);
    if (seenLastSeq > 0) {
      url.searchParams.set('since', String(seenLastSeq));
    }
    const token = getStoredToken();
    if (token) {
      url.searchParams.set('token', token);
    }

    try {
      ws = new WebSocket(url.toString());
    } catch {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      retryAttempt = 0;
      handlers.onStatusChange('connected');
      pingTimer = window.setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
        }
      }, 25_000);
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data as string) as WsServerEvent;
        if (msg.type === 'ball') {
          if (msg.seq <= seenLastSeq) return; // client deduplication
          seenLastSeq = msg.seq;
          setLastSeq(matchId, msg.seq);
        }
        handlers.onEvent(msg);
      } catch {
        // ignore malformed frame
      }
    };

    ws.onclose = () => {
      if (pingTimer) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      if (!closedByCaller) {
        scheduleReconnect();
      }
    };

    ws.onerror = () => {
      // onclose handles retry
    };
  };

  const handleOnline = () => {
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    retryAttempt = 0;
    open();
  };
  const handleOffline = () => {
    handlers.onStatusChange('offline');
    if (ws) ws.close();
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  open();

  return () => {
    closedByCaller = true;
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    if (pingTimer) window.clearInterval(pingTimer);
    if (ws) ws.close();
  };
}
