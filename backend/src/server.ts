import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { closeRedis, initRedis } from './config/redis.js';
import {
  startProviderScheduler,
  stopProviderScheduler,
} from './services/cricket/providers/providerSync.service.js';
import {
  startSimulatorScheduler,
  stopSimulatorScheduler,
} from './services/simulator/simulator.scheduler.js';
import {
  attachWebSocketServer,
  closeWebSocketServer,
} from './services/websocket/websocket.server.js';

async function bootstrap() {
  const app = createApp();
  const server = http.createServer(app);

  // Connect MongoDB if configured
  if (env.MONGODB_URI) {
    try {
      await connectDatabase();
    } catch {
      logger.error('Starting server without active MongoDB connection. Check MONGODB_URI.');
    }
  } else {
    logger.warn('MONGODB_URI is empty. Configure backend/.env to enable full persistence.');
  }

  // Optional Redis adapter for multi-instance WebSocket scaling
  await initRedis();

  // Attach native WebSocket server at /ws
  attachWebSocketServer(server);

  server.listen(env.PORT, () => {
    logger.info(`Krikbuzz Live backend listening on http://localhost:${env.PORT}`, {
      env: env.NODE_ENV,
      wsPath: '/ws',
      simulatorEnabled: env.SIMULATOR_ENABLED,
    });
  });

  // Start background jobs once DB is available
  if (env.MONGODB_URI) {
    try {
      await startSimulatorScheduler();
      startProviderScheduler();
    } catch (err) {
      logger.warn('Background schedulers failed to start', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal}, shutting down gracefully...`);

    stopProviderScheduler();
    await stopSimulatorScheduler();
    await closeWebSocketServer();

    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeRedis();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Fatal startup error', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
