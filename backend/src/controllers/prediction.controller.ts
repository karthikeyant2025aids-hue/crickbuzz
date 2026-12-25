import type { Request, Response, NextFunction } from 'express';
import { Prediction } from '../models/Prediction.js';
import { toPredictionDTO } from '../utils/mappers.js';
import { submitPrediction } from '../services/cricket/prediction.service.js';
import { getGlobalLeaderboard, getMatchLeaderboard } from '../services/cricket/leaderboard.service.js';

export async function createPrediction(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const { innings, over, bucket } = req.body as {
      innings: number;
      over: number;
      bucket: '0-5' | '6-10' | '11+';
    };

    const prediction = await submitPrediction({
      userId: req.user!.id,
      userName: req.user!.name,
      matchId,
      innings,
      over,
      bucket,
    });

    res.status(201).json({
      prediction,
      cycle: prediction.cycle,
      over: prediction.over,
      innings: prediction.innings,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchLeaderboardHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || '50'), 10) || 50));
    const leaderboard = await getMatchLeaderboard(matchId, limit);
    res.status(200).json({ matchId, leaderboard });
  } catch (err) {
    next(err);
  }
}

export async function getGlobalLeaderboardHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const scope = req.query.scope === 'daily' ? 'daily' : 'global';
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || '50'), 10) || 50));
    const leaderboard = await getGlobalLeaderboard(scope, limit);
    res.status(200).json({ scope, leaderboard });
  } catch (err) {
    next(err);
  }
}

export async function getMyPredictions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = typeof req.query.matchId === 'string' ? req.query.matchId : '';
    const filter: Record<string, unknown> = { userId: req.user!.id };
    if (matchId) filter.matchId = matchId;

    const docs = await Prediction.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    const predictions = docs.map((d) =>
      toPredictionDTO(d as unknown as Parameters<typeof toPredictionDTO>[0])
    );
    res.status(200).json({ predictions });
  } catch (err) {
    next(err);
  }
}
