import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

let pubClient: Redis | null = null;
let subClient: Redis | null = null;
let kvClient: Redis | null = null;

export async function initRedis(): Promise<boolean> {
  if (!env.REDIS_URL) {
    logger.info('REDIS_URL not set; running in single-instance mode');
    return false;
  }
  try {
    pubClient = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 3, lazyConnect: true });
    subClient = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 3, lazyConnect: true });
    kvClient = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 3, lazyConnect: true });

    await Promise.all([pubClient.connect(), subClient.connect(), kvClient.connect()]);

    for (const c of [pubClient, subClient, kvClient]) {
      c.on('error', (err: Error) => {
        logger.warn('Redis error', { error: err.message });
      });
    }

    logger.info('Redis connected for multi-instance pub/sub');
    return true;
  } catch (err) {
    logger.warn('Redis connection failed; falling back to single-instance mode', {
      error: err instanceof Error ? err.message : String(err),
    });
    await closeRedis();
    return false;
  }
}

export function getRedisClients() {
  return { pubClient, subClient, kvClient };
}

export function isRedisReady(): boolean {
  return Boolean(pubClient && pubClient.status === 'ready');
}

export async function closeRedis(): Promise<void> {
  const clients = [pubClient, subClient, kvClient].filter(Boolean) as Redis[];
  pubClient = null;
  subClient = null;
  kvClient = null;
  await Promise.allSettled(clients.map((c) => c.quit()));
}
