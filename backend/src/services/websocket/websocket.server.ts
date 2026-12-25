import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { verifyAuthToken } from '../../middleware/auth.middleware.js';
import { initRedisBroadcastAdapter } from './broadcaster.js';
import { replayMissedBalls } from './replay.service.js';
import { subscriptionManager, type ClientConnection } from './subscriptionManager.js';

let wss: WebSocketServer | null = null;
let heartbeatTimer: NodeJS.Timeout | null = null;

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // allow non-browser clients (tests, CLI, load tests)
  if (!env.isProd) return true;
  return env.allowedOrigins.some((allowed) => allowed === origin || allowed === '*');
}

export function attachWebSocketServer(server: HttpServer): WebSocketServer {
  initRedisBroadcastAdapter();

  wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 32 * 1024,
  });

  wss.on('connection', (ws: WebSocket, req) => {
    const origin = req.headers.origin;
    if (!isOriginAllowed(origin)) {
      ws.close(4003, 'Origin not allowed');
      return;
    }

    const reqUrl = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const matchId = (reqUrl.searchParams.get('matchId') || 'demo').trim();
    const sinceParam = reqUrl.searchParams.get('since');
    const shouldReplay = sinceParam !== null && sinceParam !== '';
    const sinceSeq = shouldReplay ? Number.parseInt(sinceParam, 10) : 0;

    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(matchId)) {
      ws.close(4000, 'Invalid matchId');
      return;
    }

    if (!subscriptionManager.canAccept(matchId)) {
      ws.close(4029, 'Server connection limit reached');
      return;
    }

    // Optional token for user-scoped notification events (public scores do NOT require auth)
    let userId: string | undefined;
    const tokenParam = reqUrl.searchParams.get('token');
    if (tokenParam) {
      try {
        const payload = verifyAuthToken(tokenParam);
        userId = payload.sub;
      } catch {
        // Proceed as guest for public match scores
      }
    }

    const conn: ClientConnection = {
      id: crypto.randomBytes(6).toString('hex'),
      ws,
      matchId,
      userId,
      isAlive: true,
      isReplaying: shouldReplay,
      replayBuffer: [],
      maxBufferSize: 500,
      lastSentSeq: 0,
      connectedAt: Date.now(),
    };

    subscriptionManager.add(conn);

    // Immediately inform client of connected match status & viewer count
    try {
      ws.send(
        JSON.stringify({
          type: 'match_status',
          eventId: `conn-${conn.id}`,
          matchId,
          data: {
            status: 'live',
            cycle: 0,
            viewers: subscriptionManager.getMatchViewerCount(matchId),
          },
        })
      );
    } catch {
      // ignore
    }

    if (shouldReplay && Number.isFinite(sinceSeq) && sinceSeq >= 0) {
      replayMissedBalls(conn, sinceSeq).catch((err) => {
        logger.warn('WS replay failed', {
          matchId,
          sinceSeq,
          error: err instanceof Error ? err.message : String(err),
        });
        conn.isReplaying = false;
      });
    } else {
      conn.isReplaying = false;
    }

    ws.on('pong', () => {
      conn.isAlive = true;
    });

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as { type?: string; ts?: number };
        if (parsed.type === 'ping') {
          conn.isAlive = true;
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {
        ws.send(
          JSON.stringify({
            type: 'error',
            code: 'INVALID_WS_MESSAGE',
            message: 'WebSocket message must be valid JSON',
          })
        );
      }
    });

    ws.on('close', () => {
      subscriptionManager.remove(conn);
    });

    ws.on('error', () => {
      subscriptionManager.remove(conn);
    });
  });

  heartbeatTimer = setInterval(() => {
    for (const conn of subscriptionManager.getAllConnections()) {
      if (!conn.isAlive) {
        subscriptionManager.remove(conn);
        conn.ws.terminate();
        continue;
      }
      conn.isAlive = false;
      try {
        conn.ws.ping();
      } catch {
        subscriptionManager.remove(conn);
        conn.ws.terminate();
      }
    }
  }, 30_000);
  heartbeatTimer.unref();

  logger.info('WebSocket server attached at /ws');
  return wss;
}

export function closeWebSocketServer(): Promise<void> {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  return new Promise((resolve) => {
    if (!wss) {
      resolve();
      return;
    }
    for (const conn of subscriptionManager.getAllConnections()) {
      try {
        conn.ws.close(1001, 'Server shutting down');
      } catch {
        // ignore
      }
    }
    wss.close(() => {
      wss = null;
      resolve();
    });
  });
}
