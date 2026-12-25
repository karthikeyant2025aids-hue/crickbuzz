import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError, formatErrorResponse } from '../utils/errors.js';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json(formatErrorResponse(err.code, err.message, err.details));
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    res.status(400).json(formatErrorResponse('VALIDATION_ERROR', details[0]?.message || 'Invalid input', details));
    return;
  }

  const mongoErr = err as { code?: number; name?: string; message?: string; status?: number; type?: string };
  if (mongoErr?.code === 11000) {
    res.status(409).json(formatErrorResponse('DUPLICATE_RESOURCE', 'Resource already exists'));
    return;
  }

  if (mongoErr?.type === 'entity.parse.failed') {
    res.status(400).json(formatErrorResponse('INVALID_JSON', 'Malformed JSON request body'));
    return;
  }

  logger.error('Unhandled request error', {
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    error: err instanceof Error ? err.message : String(err),
    stack: env.isProd ? undefined : err instanceof Error ? err.stack : undefined,
  });

  res
    .status(500)
    .json(
      formatErrorResponse(
        'INTERNAL_ERROR',
        env.isProd ? 'An unexpected error occurred' : mongoErr?.message || 'Internal server error'
      )
    );
}
