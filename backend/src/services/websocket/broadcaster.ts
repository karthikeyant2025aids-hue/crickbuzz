import type { WsServerEvent } from '@krikbuzz/shared';
import { getRedisClients } from '../../config/redis.js';
import { logger } from '../../config/logger.js';
import { INSTANCE_ID } from '../../utils/jobLock.js';
import { subscriptionManager, type ClientConnection } from './subscriptionManager.js';

const MAX_BUFFERED_BYTES = 1024 * 1024; // 1 MB backpressure guard
const REDIS_CHANNEL = 'krikbuzz:ws:events';

let redisSubscribed = false;

interface RedisEnvelope {
  origin: string;
  target: 'match' | 'user';
  targetId: string;
  event: WsServerEvent;
}

function sendSafe(conn: ClientConnection, event: WsServerEvent): void {
  if (conn.ws.readyState !== 1) return; // WebSocket.OPEN

  if (conn.isReplaying) {
    if (conn.replayBuffer.length >= conn.maxBufferSize) {
      // Recoverable overflow: client will reconnect and replay from its last processed seq
      conn.ws.close(4009, 'Replay buffer overflow; reconnect to resume');
      return;
    }
    conn.replayBuffer.push(event);
    return;
  }

  if (conn.ws.bufferedAmount > MAX_BUFFERED_BYTES) {
    conn.ws.close(4013, 'Slow consumer backpressure');
    return;
  }

  if (event.type === 'ball') {
    if (event.seq <= conn.lastSentSeq) return;
    conn.lastSentSeq = event.seq;
  }

  try {
    conn.ws.send(JSON.stringify(event));
  } catch (err) {
    logger.debug('WS send failed', { error: err instanceof Error ? err.message : String(err) });
  }
}

export function initRedisBroadcastAdapter(): void {
  const { subClient } = getRedisClients();
  if (!subClient || redisSubscribed) return;
  redisSubscribed = true;

  subClient.subscribe(REDIS_CHANNEL).catch((err: Error) => {
    logger.warn('Failed to subscribe Redis WS channel', { error: err.message });
  });

  subClient.on('message', (channel: string, raw: string) => {
    if (channel !== REDIS_CHANNEL) return;
    try {
      const env = JSON.parse(raw) as RedisEnvelope;
      if (env.origin === INSTANCE_ID) return; // already fanned out locally
      if (env.target === 'match') {
        deliverLocalMatch(env.targetId, env.event);
      } else if (env.target === 'user') {
        deliverLocalUser(env.targetId, env.event);
      }
    } catch {
      // ignore malformed pub/sub message
    }
  });
}

function deliverLocalMatch(matchId: string, event: WsServerEvent): void {
  const conns = subscriptionManager.getMatchConnections(matchId);
  for (const conn of conns) {
    sendSafe(conn, event);
  }
}

function deliverLocalUser(userId: string, event: WsServerEvent): void {
  const conns = subscriptionManager.getUserConnections(userId);
  for (const conn of conns) {
    sendSafe(conn, event);
  }
}

export function broadcastToMatch(matchId: string, event: WsServerEvent): void {
  deliverLocalMatch(matchId, event);

  const { pubClient } = getRedisClients();
  if (pubClient && pubClient.status === 'ready') {
    const payload: RedisEnvelope = {
      origin: INSTANCE_ID,
      target: 'match',
      targetId: matchId,
      event,
    };
    pubClient.publish(REDIS_CHANNEL, JSON.stringify(payload)).catch(() => undefined);
  }
}

export function broadcastToUser(userId: string, event: WsServerEvent): void {
  deliverLocalUser(userId, event);

  const { pubClient } = getRedisClients();
  if (pubClient && pubClient.status === 'ready') {
    const payload: RedisEnvelope = {
      origin: INSTANCE_ID,
      target: 'user',
      targetId: userId,
      event,
    };
    pubClient.publish(REDIS_CHANNEL, JSON.stringify(payload)).catch(() => undefined);
  }
}

export function flushConnectionReplayBuffer(conn: ClientConnection): void {
  while (conn.replayBuffer.length > 0) {
    const evt = conn.replayBuffer.shift()!;
    if (conn.ws.readyState !== 1) return;
    if (evt.type === 'ball') {
      if (evt.seq <= conn.lastSentSeq) continue;
      conn.lastSentSeq = evt.seq;
    }
    try {
      conn.ws.send(JSON.stringify(evt));
    } catch {
      return;
    }
  }
  conn.isReplaying = false;
}
