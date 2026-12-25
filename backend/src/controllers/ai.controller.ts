import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors.js';
import { checkAiRateLimit } from '../middleware/rateLimit.middleware.js';
import { askMatchQuestion } from '../services/ai/askMatch.service.js';

export async function askMatch(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const { question } = req.body as { question: string };
    const key = req.user?.id || req.ip || 'anon';

    if (!checkAiRateLimit(key)) {
      throw new AppError(429, 'AI_RATE_LIMITED', 'Too many questions. Please wait a minute.');
    }

    const result = await askMatchQuestion(matchId, question);
    res.status(200).json({
      answer: result.answer,
      intent: result.intent,
      source: result.source,
      dataTimestamp: result.dataTimestamp,
    });
  } catch (err) {
    next(err);
  }
}
