import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env, hasAIProvider, hasRealCricketProvider } from './config/env.js';
import { isDatabaseReady } from './config/database.js';
import { isRedisReady } from './config/redis.js';
import { logger } from './config/logger.js';
import { errorHandler } from './middleware/error.middleware.js';
import { generalLimiter } from './middleware/rateLimit.middleware.js';
import { authRoutes } from './routes/auth.routes.js';
import { matchRoutes } from './routes/match.routes.js';
import { predictionRoutes } from './routes/prediction.routes.js';
import { profileRoutes } from './routes/profile.routes.js';
import { notificationRoutes } from './routes/notification.routes.js';
import { adminRoutes } from './routes/admin.routes.js';
import { formatErrorResponse } from './utils/errors.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (!env.isProd) return callback(null, true);
        if (env.allowedOrigins.includes(origin) || env.allowedOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '256kb' }));

  // Attach request ID & minimal request logging
  app.use((req: Request, res: Response, next: NextFunction) => {
    const reqId = (req.headers['x-request-id'] as string) || crypto.randomBytes(6).toString('hex');
    req.requestId = reqId;
    res.setHeader('x-request-id', reqId);
    const start = Date.now();
    res.on('finish', () => {
      if (req.path !== '/api/health') {
        logger.debug('HTTP request', {
          requestId: reqId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Date.now() - start,
        });
      }
    });
    next();
  });

  app.use('/api', generalLimiter);

  // Required liveness endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  // Readiness endpoint (no secrets exposed)
  app.get('/api/ready', (_req: Request, res: Response) => {
    const dbReady = isDatabaseReady();
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ready' : 'not_ready',
      dependencies: {
        mongodb: dbReady ? 'connected' : 'disconnected',
        redis: env.REDIS_URL ? (isRedisReady() ? 'connected' : 'unavailable') : 'disabled',
        cricketProvider: hasRealCricketProvider() ? 'configured' : 'unconfigured',
        aiProvider: hasAIProvider() ? 'configured' : 'fallback_only',
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api', predictionRoutes);
  app.use('/api/users', profileRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json(formatErrorResponse('NOT_FOUND', 'API endpoint not found'));
  });

  app.use(errorHandler);
  return app;
}
