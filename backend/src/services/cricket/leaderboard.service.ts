import type { AchievementDTO, LeaderboardEntryDTO } from '@krikbuzz/shared';
import { Prediction } from '../../models/Prediction.js';
import { User } from '../../models/User.js';

export async function getMatchLeaderboard(
  matchId: string,
  limit = 50
): Promise<LeaderboardEntryDTO[]> {
  const rows = await Prediction.aggregate([
    { $match: { matchId, status: 'scored' } },
    {
      $group: {
        _id: '$userId',
        name: { $first: '$userName' },
        totalPoints: { $sum: '$points' },
        predictions: { $sum: 1 },
        exactCount: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
        adjacentCount: { $sum: { $cond: [{ $eq: ['$points', 3] }, 1, 0] } },
      },
    },
    { $sort: { totalPoints: -1, exactCount: -1, predictions: 1, name: 1 } },
    { $limit: limit },
  ]);

  const userIds = rows.map((r) => r._id);
  const users = await User.find({ _id: { $in: userIds } })
    .select('name avatar predictionStats.currentStreak')
    .lean();
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  return rows.map((r, idx) => {
    const u = userMap.get(String(r._id));
    const accuracy =
      r.predictions > 0 ? Number(((r.exactCount / r.predictions) * 100).toFixed(1)) : 0;
    return {
      rank: idx + 1,
      userId: String(r._id),
      name: u?.name || r.name || 'Fan',
      avatar: u?.avatar || '',
      totalPoints: r.totalPoints,
      predictions: r.predictions,
      exactCount: r.exactCount,
      adjacentCount: r.adjacentCount,
      accuracy,
      streak: u?.predictionStats?.currentStreak ?? 0,
    };
  });
}

export async function getGlobalLeaderboard(
  scope: 'global' | 'daily' = 'global',
  limit = 50
): Promise<LeaderboardEntryDTO[]> {
  if (scope === 'daily') {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const rows = await Prediction.aggregate([
      { $match: { status: 'scored', scoredAt: { $gte: startOfDay } } },
      {
        $group: {
          _id: '$userId',
          name: { $first: '$userName' },
          totalPoints: { $sum: '$points' },
          predictions: { $sum: 1 },
          exactCount: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
          adjacentCount: { $sum: { $cond: [{ $eq: ['$points', 3] }, 1, 0] } },
        },
      },
      { $sort: { totalPoints: -1, exactCount: -1, predictions: 1 } },
      { $limit: limit },
    ]);
    return rows.map((r, idx) => ({
      rank: idx + 1,
      userId: String(r._id),
      name: r.name || 'Fan',
      totalPoints: r.totalPoints,
      predictions: r.predictions,
      exactCount: r.exactCount,
      adjacentCount: r.adjacentCount,
      accuracy: r.predictions > 0 ? Number(((r.exactCount / r.predictions) * 100).toFixed(1)) : 0,
      streak: 0,
    }));
  }

  // Uses indexed User.totalPoints directly without scanning every prediction!
  const users = await User.find({ role: { $in: ['fan', 'admin'] } })
    .sort({ totalPoints: -1, 'predictionStats.exact': -1, createdAt: 1 })
    .limit(limit)
    .select('name avatar totalPoints predictionStats')
    .lean();

  return users.map((u, idx) => {
    const total = u.predictionStats?.total ?? 0;
    const exact = u.predictionStats?.exact ?? 0;
    const adjacent = u.predictionStats?.adjacent ?? 0;
    return {
      rank: idx + 1,
      userId: String(u._id),
      name: u.name,
      avatar: u.avatar || '',
      totalPoints: u.totalPoints || 0,
      predictions: total,
      exactCount: exact,
      adjacentCount: adjacent,
      accuracy: total > 0 ? Number(((exact / total) * 100).toFixed(1)) : 0,
      streak: u.predictionStats?.currentStreak ?? 0,
    };
  });
}

export async function getUserRank(userId: string): Promise<number | null> {
  const user = await User.findById(userId)
    .select('totalPoints predictionStats.exact')
    .lean<{ totalPoints?: number; predictionStats?: { exact?: number } } | null>();
  if (!user) return null;
  const ahead = await User.countDocuments({
    $or: [
      { totalPoints: { $gt: user.totalPoints || 0 } },
      {
        totalPoints: user.totalPoints || 0,
        'predictionStats.exact': { $gt: user.predictionStats?.exact ?? 0 },
      },
    ],
  });
  return ahead + 1;
}

export function evaluateNewAchievements(
  stats: { total: number; exact: number; adjacent: number; bestStreak: number },
  totalPoints: number,
  existing: AchievementDTO[]
): AchievementDTO[] {
  const have = new Set(existing.map((a) => a.id));
  const unlocked: AchievementDTO[] = [];
  const now = new Date().toISOString();

  const tryUnlock = (id: string, title: string, description: string, icon: string) => {
    if (!have.has(id)) {
      unlocked.push({ id, title, description, icon, unlockedAt: now });
      have.add(id);
    }
  };

  if (stats.total >= 1) {
    tryUnlock('first_prediction', 'First Prediction', 'Submitted and scored your first over prediction.', '🎯');
  }
  if (stats.exact >= 1) {
    tryUnlock('perfect_call', 'Perfect Call', 'Nailed an exact next-over run bucket.', '⚡');
  }
  if (stats.exact >= 3) {
    tryUnlock('three_exact', 'Hat-Trick Seer', 'Scored 3 exact over predictions.', '🔥');
  }
  if (stats.bestStreak >= 3) {
    tryUnlock('streak_3', 'On a Roll', 'Hit 3 consecutive exact predictions.', '🚀');
  }
  if (totalPoints >= 50) {
    tryUnlock('points_50', 'Boundary Expert', 'Earned 50+ points in the Prediction Arena.', '🏆');
  }
  if (totalPoints >= 150) {
    tryUnlock('match_champion', 'Match Champion', 'Reached 150+ total prediction points.', '👑');
  }

  return unlocked;
}
