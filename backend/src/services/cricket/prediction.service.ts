import { getRunsBucket, scorePredictionBucket, type PredictionBucket, type PredictionDTO } from '@krikbuzz/shared';
import { Ball } from '../../models/Ball.js';
import { Match } from '../../models/Match.js';
import { Prediction } from '../../models/Prediction.js';
import { User } from '../../models/User.js';
import { AppError } from '../../utils/errors.js';
import { toPredictionDTO } from '../../utils/mappers.js';
import { createNotificationSafe } from '../notifications/notification.service.js';
import { evaluateNewAchievements, getMatchLeaderboard } from './leaderboard.service.js';
import { broadcastToMatch } from '../websocket/broadcaster.js';

export async function submitPrediction(params: {
  userId: string;
  userName: string;
  matchId: string;
  innings: number;
  over: number; // zero-based internally
  bucket: PredictionBucket;
}): Promise<PredictionDTO> {
  const { userId, userName, matchId, innings, over, bucket } = params;
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
  }
  if (match.status !== 'live') {
    throw new AppError(400, 'MATCH_NOT_LIVE', 'Predictions are only open during live matches');
  }
  if (match.sourceType === 'demo' && match.simulatorState?.phase === 'match_end') {
    throw new AppError(400, 'MATCH_ENDED', 'Current demo cycle has ended; wait for the next cycle');
  }
  if (match.dataGranularity === 'snapshot_only' || match.isDelayed) {
    throw new AppError(
      400,
      'PREDICTIONS_UNAVAILABLE',
      'Predictions are disabled for matches without timely ball-by-ball data'
    );
  }
  if (over < 0 || over >= match.oversPerInnings) {
    throw new AppError(
      400,
      'INVALID_OVER',
      `Target over must be between 0 and ${match.oversPerInnings - 1} (display Over 1–${match.oversPerInnings})`
    );
  }

  // Server-authoritative check: if ANY delivery (including illegal) for target over already exists, it is locked!
  const existingBallInTarget = await Ball.findOne({
    matchId,
    cycle: match.currentCycle,
    innings,
    overNumber: over,
  }).lean();

  if (existingBallInTarget) {
    throw new AppError(
      409,
      'OVER_LOCKED',
      `Over ${over + 1} (Innings ${innings}) has already started and predictions are locked`
    );
  }

  // Cannot predict for an already-completed innings
  if (innings < match.currentInnings) {
    throw new AppError(400, 'INNINGS_COMPLETED', 'Cannot predict for a completed innings');
  }

  // Fast explicit duplicate guard (protects even before background index creation completes)
  const existingPrediction = await Prediction.findOne({
    userId,
    matchId,
    cycle: match.currentCycle,
    innings,
    over,
  }).lean();
  if (existingPrediction) {
    throw new AppError(
      409,
      'DUPLICATE_PREDICTION',
      `You already submitted a prediction for Innings ${innings}, Over ${over + 1}`
    );
  }

  try {
    const doc = await Prediction.create({
      userId,
      userName,
      matchId,
      cycle: match.currentCycle,
      innings,
      over,
      bucket,
      status: 'open',
      points: 0,
    });
    return toPredictionDTO(doc);
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      throw new AppError(
        409,
        'DUPLICATE_PREDICTION',
        `You already submitted a prediction for Innings ${innings}, Over ${over + 1}`
      );
    }
    throw err;
  }
}

/**
 * Atomically locks all open predictions when the FIRST delivery (legal or illegal)
 * of a target over is committed.
 */
export async function lockPredictionsForOver(
  matchId: string,
  cycle: number,
  innings: number,
  overNumber: number
): Promise<number> {
  const res = await Prediction.updateMany(
    { matchId, cycle, innings, over: overNumber, status: 'open' },
    { $set: { status: 'locked' } }
  );
  return res.modifiedCount;
}

/**
 * Scores all open/locked predictions for a completed over idempotently.
 * Each prediction is transitioned to 'scored' via atomic conditional update so it is scored EXACTLY ONCE.
 */
export async function scorePredictionsForOver(
  matchId: string,
  cycle: number,
  innings: number,
  overNumber: number
): Promise<{ scoredCount: number; actualRuns: number; actualBucket: PredictionBucket }> {
  const balls = await Ball.find({ matchId, cycle, innings, overNumber }).lean();
  const actualRuns = balls.reduce((sum, b) => sum + b.totalRuns, 0);
  const actualBucket = getRunsBucket(actualRuns);

  const candidates = await Prediction.find({
    matchId,
    cycle,
    innings,
    over: overNumber,
    status: { $in: ['open', 'locked'] },
  }).lean();

  let scoredCount = 0;

  for (const pred of candidates) {
    const points = scorePredictionBucket(pred.bucket as PredictionBucket, actualBucket);
    const now = new Date();
    // Atomic idempotency guard: only update if still open/locked
    const updated = await Prediction.findOneAndUpdate(
      { _id: pred._id, status: { $in: ['open', 'locked'] } },
      {
        $set: {
          status: 'scored',
          actualRuns,
          actualBucket,
          points,
          scoredAt: now,
        },
      },
      { returnDocument: 'after' }
    );
    if (!updated) continue;
    scoredCount += 1;

    const isExact = points === 10;
    const isAdjacent = points === 3;

    const user = await User.findById(pred.userId);
    if (user) {
      user.totalPoints = (user.totalPoints || 0) + points;
      user.predictionStats = user.predictionStats || {
        total: 0,
        exact: 0,
        adjacent: 0,
        currentStreak: 0,
        bestStreak: 0,
      };
      user.predictionStats.total += 1;
      if (isExact) {
        user.predictionStats.exact += 1;
        user.predictionStats.currentStreak += 1;
        if (user.predictionStats.currentStreak > user.predictionStats.bestStreak) {
          user.predictionStats.bestStreak = user.predictionStats.currentStreak;
        }
      } else {
        user.predictionStats.currentStreak = 0;
        if (isAdjacent) user.predictionStats.adjacent += 1;
      }

      const newlyUnlocked = evaluateNewAchievements(
        user.predictionStats,
        user.totalPoints,
        user.achievements || []
      );
      if (newlyUnlocked.length > 0) {
        user.achievements.push(...newlyUnlocked);
      }
      await user.save();

      if (user.notificationPreferences?.predictions !== false) {
        await createNotificationSafe({
          userId: pred.userId,
          matchId,
          dedupKey: `pred:${String(pred._id)}`,
          type: 'prediction_scored',
          title: isExact ? 'Perfect Prediction! +10 pts' : isAdjacent ? 'Close Call! +3 pts' : 'Prediction Result',
          message: `Innings ${innings}, Over ${overNumber + 1}: actual ${actualRuns} runs (${actualBucket}). You predicted ${pred.bucket} and earned ${points} pts.`,
        });
      }

      for (const ach of newlyUnlocked) {
        if (user.notificationPreferences?.achievements !== false) {
          await createNotificationSafe({
            userId: pred.userId,
            matchId,
            dedupKey: `ach:${ach.id}:${String(user._id)}`,
            type: 'achievement',
            title: `Achievement Unlocked: ${ach.title}`,
            message: ach.description,
          });
        }
      }
    }
  }

  if (scoredCount > 0) {
    broadcastToMatch(matchId, {
      type: 'prediction_result',
      eventId: `pr-${matchId}-${cycle}-${innings}-${overNumber}`,
      matchId,
      cycle,
      data: { innings, over: overNumber, actualRuns, actualBucket, scoredCount },
    });

    const leaderboard = await getMatchLeaderboard(matchId, 20);
    broadcastToMatch(matchId, {
      type: 'leaderboard',
      eventId: `lb-${matchId}-${cycle}-${innings}-${overNumber}`,
      matchId,
      data: leaderboard,
    });
  }

  return { scoredCount, actualRuns, actualBucket };
}

/**
 * Voids open/locked predictions for incomplete or abandoned overs when an innings or match ends.
 */
export async function voidUnfinishedPredictions(
  matchId: string,
  cycle: number,
  innings?: number
): Promise<number> {
  const filter: Record<string, unknown> = {
    matchId,
    cycle,
    status: { $in: ['open', 'locked'] },
  };
  if (typeof innings === 'number') filter.innings = innings;
  const res = await Prediction.updateMany(filter, {
    $set: { status: 'void', points: 0, scoredAt: new Date() },
  });
  return res.modifiedCount;
}
