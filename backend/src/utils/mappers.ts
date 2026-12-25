import type {
  BallDTO,
  ChatMessageDTO,
  CommentaryEntryDTO,
  MatchDTO,
  NotificationDTO,
  PredictionDTO,
  UserDTO,
} from '@krikbuzz/shared';
import type { IUser } from '../models/User.js';
import type { IMatch } from '../models/Match.js';
import type { IBall } from '../models/Ball.js';
import type { IPrediction } from '../models/Prediction.js';
import type { IChatMessage } from '../models/ChatMessage.js';
import type { ICommentary } from '../models/Commentary.js';
import type { INotification } from '../models/Notification.js';

export function toUserDTO(user: IUser): UserDTO {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar || '',
    favouriteTeams: user.favouriteTeams || [],
    totalPoints: user.totalPoints || 0,
    predictionStats: {
      total: user.predictionStats?.total ?? 0,
      exact: user.predictionStats?.exact ?? 0,
      adjacent: user.predictionStats?.adjacent ?? 0,
      currentStreak: user.predictionStats?.currentStreak ?? 0,
      bestStreak: user.predictionStats?.bestStreak ?? 0,
    },
    achievements: user.achievements || [],
    notificationPreferences: {
      matchStart: user.notificationPreferences?.matchStart ?? true,
      wickets: user.notificationPreferences?.wickets ?? false,
      boundaries: user.notificationPreferences?.boundaries ?? false,
      inningsBreak: user.notificationPreferences?.inningsBreak ?? true,
      matchResult: user.notificationPreferences?.matchResult ?? true,
      predictions: user.notificationPreferences?.predictions ?? true,
      achievements: user.notificationPreferences?.achievements ?? true,
    },
    isMuted: Boolean(
      user.isMuted && (!user.mutedUntil || user.mutedUntil.getTime() > Date.now())
    ),
    createdAt: user.createdAt ? user.createdAt.toISOString() : new Date().toISOString(),
  };
}

export function toMatchDTO(m: IMatch): MatchDTO {
  const targetOver = m.predictionAvailability?.targetOver;
  return {
    id: m.matchId,
    provider: m.provider,
    providerMatchId: m.providerMatchId || undefined,
    sourceType: m.sourceType,
    title: m.title,
    series: m.series,
    format: m.format,
    oversPerInnings: m.oversPerInnings,
    teams: m.teams,
    venue: m.venue,
    startTime: m.startTime ? m.startTime.toISOString() : new Date().toISOString(),
    status: m.status,
    statusNote: m.statusNote || undefined,
    currentInnings: m.currentInnings,
    currentScore: m.currentScore || null,
    inningsScores: m.inningsScores || [],
    target: m.target ?? null,
    requiredRunRate: m.requiredRunRate ?? null,
    runsRequired: m.runsRequired ?? null,
    ballsRemaining: m.ballsRemaining ?? null,
    currentCycle: m.currentCycle,
    lastSeq: m.lastSeq,
    dataGranularity: m.dataGranularity,
    isDelayed: Boolean(m.isDelayed),
    providerUpdatedAt: m.providerUpdatedAt ? m.providerUpdatedAt.toISOString() : null,
    lastSyncedAt: m.lastSyncedAt ? m.lastSyncedAt.toISOString() : null,
    predictionAvailability: {
      enabled: Boolean(m.predictionAvailability?.enabled),
      reason: m.predictionAvailability?.reason || undefined,
      targetInnings: m.predictionAvailability?.targetInnings,
      targetOver,
      displayTargetOver: typeof targetOver === 'number' ? targetOver + 1 : undefined,
    },
    simulatorState:
      m.sourceType === 'demo' && m.simulatorState
        ? {
            running: Boolean(m.simulatorState.running),
            intervalMs: m.simulatorState.intervalMs || 3000,
            phase: m.simulatorState.phase || 'innings1',
            nextCycleAt: m.simulatorState.nextCycleAt
              ? m.simulatorState.nextCycleAt.toISOString()
              : null,
          }
        : undefined,
    winnerTeamId: m.winnerTeamId ?? null,
    resultText: m.resultText ?? null,
    isEnabled: m.isEnabled,
  };
}

export function toBallDTO(b: IBall): BallDTO {
  return {
    matchId: b.matchId,
    cycle: b.cycle,
    seq: b.seq,
    providerEventId: b.providerEventId || undefined,
    innings: b.innings,
    overNumber: b.overNumber,
    deliveryNumber: b.deliveryNumber,
    displayOver: b.displayOver,
    battingTeamId: b.battingTeamId,
    bowlingTeamId: b.bowlingTeamId,
    batterId: b.batterId,
    batterName: b.batterName,
    nonStrikerId: b.nonStrikerId,
    nonStrikerName: b.nonStrikerName,
    bowlerId: b.bowlerId,
    bowlerName: b.bowlerName,
    batterRuns: b.batterRuns,
    extras: {
      wides: b.extras?.wides ?? 0,
      noBalls: b.extras?.noBalls ?? 0,
      byes: b.extras?.byes ?? 0,
      legByes: b.extras?.legByes ?? 0,
      penaltyRuns: b.extras?.penaltyRuns ?? 0,
      total: b.extras?.total ?? 0,
    },
    totalRuns: b.totalRuns,
    extraType: b.extraType,
    isLegalDelivery: b.isLegalDelivery,
    isWicket: b.isWicket,
    dismissedPlayerId: b.dismissedPlayerId ?? null,
    dismissedPlayerName: b.dismissedPlayerName ?? null,
    dismissalType: b.dismissalType ?? null,
    fielderName: b.fielderName ?? null,
    commentaryText: b.commentaryText || '',
    commentaryType: b.commentaryType || 'fallback',
    scriptBallId: b.scriptBallId ?? null,
    scoreAfter: {
      runs: b.scoreAfter.runs,
      wickets: b.scoreAfter.wickets,
      legalBalls: b.scoreAfter.legalBalls,
      overs: b.scoreAfter.overs,
    },
    timestamp: b.timestamp ? b.timestamp.toISOString() : new Date().toISOString(),
  };
}

export function toPredictionDTO(p: IPrediction): PredictionDTO {
  return {
    id: String(p._id),
    userId: p.userId,
    matchId: p.matchId,
    cycle: p.cycle,
    innings: p.innings,
    over: p.over,
    displayOver: p.over + 1,
    bucket: p.bucket,
    status: p.status,
    actualRuns: p.actualRuns ?? null,
    actualBucket: p.actualBucket ?? null,
    points: p.points,
    createdAt: p.createdAt ? p.createdAt.toISOString() : new Date().toISOString(),
    scoredAt: p.scoredAt ? p.scoredAt.toISOString() : null,
  };
}

export function toChatDTO(c: IChatMessage, reactions?: Record<string, number>): ChatMessageDTO {
  return {
    id: String(c._id),
    matchId: c.matchId,
    userId: c.userId,
    userName: c.userName,
    userAvatar: c.userAvatar || '',
    userRole: c.userRole,
    text: c.text,
    moderationStatus: c.moderationStatus,
    moderationReason: c.moderationReason || undefined,
    timestamp: c.timestamp ? c.timestamp.toISOString() : new Date().toISOString(),
    reactions,
  };
}

export function toCommentaryDTO(c: ICommentary): CommentaryEntryDTO {
  return {
    id: String(c._id),
    matchId: c.matchId,
    cycle: c.cycle,
    ballSeq: c.ballSeq,
    displayOver: c.displayOver,
    innings: c.innings,
    totalRuns: c.totalRuns,
    isWicket: c.isWicket,
    isBoundary: c.isBoundary,
    isExtra: c.isExtra,
    batterName: c.batterName,
    bowlerName: c.bowlerName,
    text: c.text,
    generationType: c.generationType,
    timestamp: c.createdAt ? c.createdAt.toISOString() : new Date().toISOString(),
  };
}

export function toNotificationDTO(n: INotification): NotificationDTO {
  return {
    id: String(n._id),
    userId: n.userId,
    matchId: n.matchId || undefined,
    type: n.type,
    title: n.title,
    message: n.message,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt ? n.createdAt.toISOString() : new Date().toISOString(),
  };
}
