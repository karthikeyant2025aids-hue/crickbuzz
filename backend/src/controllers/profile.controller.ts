import type { Request, Response, NextFunction } from 'express';
import { Prediction } from '../models/Prediction.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { toPredictionDTO, toUserDTO } from '../utils/mappers.js';
import { getUserRank } from '../services/cricket/leaderboard.service.js';

export async function getMyProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    const rank = await getUserRank(req.user!.id);
    res.status(200).json({ user: toUserDTO(user), rank });
  } catch (err) {
    next(err);
  }
}

export async function updateMyProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Allowlist strictly — role, totalPoints, predictionStats, achievements CANNOT be modified!
    const { name, avatar, notificationPreferences } = req.body as {
      name?: string;
      avatar?: string;
      notificationPreferences?: Record<string, boolean>;
    };

    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    if (typeof name === 'string') user.name = name.trim();
    if (typeof avatar === 'string') user.avatar = avatar.trim();
    if (notificationPreferences && typeof notificationPreferences === 'object') {
      const allowedKeys = [
        'matchStart',
        'wickets',
        'boundaries',
        'inningsBreak',
        'matchResult',
        'predictions',
        'achievements',
      ] as const;
      for (const k of allowedKeys) {
        if (typeof notificationPreferences[k] === 'boolean') {
          user.notificationPreferences[k] = notificationPreferences[k];
        }
      }
      user.markModified('notificationPreferences');
    }

    await user.save();
    res.status(200).json({ user: toUserDTO(user) });
  } catch (err) {
    next(err);
  }
}

export async function getMyPerformance(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const user = await User.findById(userId);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    const rank = await getUserRank(userId);

    const recentDocs = await Prediction.find({ userId }).sort({ createdAt: -1 }).limit(50).lean();
    const history = recentDocs.map((d) =>
      toPredictionDTO(d as unknown as Parameters<typeof toPredictionDTO>[0])
    );

    const byMatchAgg = await Prediction.aggregate([
      { $match: { userId, status: 'scored' } },
      {
        $group: {
          _id: '$matchId',
          points: { $sum: '$points' },
          predictions: { $sum: 1 },
          exact: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
          adjacent: { $sum: { $cond: [{ $eq: ['$points', 3] }, 1, 0] } },
        },
      },
      { $sort: { points: -1 } },
    ]);

    const total = user.predictionStats?.total ?? 0;
    const exact = user.predictionStats?.exact ?? 0;
    const accuracy = total > 0 ? Number(((exact / total) * 100).toFixed(1)) : 0;

    res.status(200).json({
      summary: {
        totalPoints: user.totalPoints || 0,
        rank,
        totalPredictions: total,
        exactPredictions: exact,
        adjacentPredictions: user.predictionStats?.adjacent ?? 0,
        accuracy,
        currentStreak: user.predictionStats?.currentStreak ?? 0,
        bestStreak: user.predictionStats?.bestStreak ?? 0,
        achievements: user.achievements || [],
      },
      pointsByMatch: byMatchAgg.map((m) => ({
        matchId: m._id,
        points: m.points,
        predictions: m.predictions,
        exact: m.exact,
        adjacent: m.adjacent,
      })),
      history,
    });
  } catch (err) {
    next(err);
  }
}

export async function addFavouriteTeam(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { teamId } = req.body as { teamId: string };
    const user = await User.findByIdAndUpdate(
      req.user!.id,
      { $addToSet: { favouriteTeams: teamId } },
      { returnDocument: 'after' }
    );
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    res.status(200).json({ favouriteTeams: user.favouriteTeams });
  } catch (err) {
    next(err);
  }
}

export async function removeFavouriteTeam(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teamId = String(req.params.teamId);
    const user = await User.findByIdAndUpdate(
      req.user!.id,
      { $pull: { favouriteTeams: teamId } },
      { returnDocument: 'after' }
    );
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    res.status(200).json({ favouriteTeams: user.favouriteTeams });
  } catch (err) {
    next(err);
  }
}
