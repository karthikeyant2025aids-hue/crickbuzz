export type UserRole = 'fan' | 'admin';

export type MatchSourceType = 'demo' | 'real';
export type MatchStatus = 'upcoming' | 'live' | 'completed' | 'abandoned';
export type MatchFormat = 't20' | 'odi' | 'test' | 't10' | 'other';

export type ExtraType = 'none' | 'wide' | 'no_ball' | 'bye' | 'leg_bye' | 'penalty';
export type DismissalType =
  | 'bowled'
  | 'caught'
  | 'lbw'
  | 'run_out'
  | 'stumped'
  | 'hit_wicket'
  | 'retired_out'
  | 'obstructing_field'
  | 'timed_out';

export type PredictionBucket = '0-5' | '6-10' | '11+';
export type PredictionStatus = 'open' | 'locked' | 'scored' | 'void';

export type ModerationStatus = 'approved' | 'rejected' | 'held' | 'removed';
export type CommentaryGenerationType = 'ai' | 'fallback' | 'provider';

export type ReactionType = 'six' | 'wicket' | 'great_shot' | 'clap' | 'fire' | 'heart';

export type NotificationType =
  | 'match_start'
  | 'wicket'
  | 'boundary'
  | 'innings_break'
  | 'match_result'
  | 'prediction_scored'
  | 'achievement';

export interface NotificationPreferences {
  matchStart: boolean;
  wickets: boolean;
  boundaries: boolean;
  inningsBreak: boolean;
  matchResult: boolean;
  predictions: boolean;
  achievements: boolean;
}

export interface AchievementDTO {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string;
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  favouriteTeams: string[];
  totalPoints: number;
  predictionStats: {
    total: number;
    exact: number;
    adjacent: number;
    currentStreak: number;
    bestStreak: number;
  };
  achievements: AchievementDTO[];
  notificationPreferences: NotificationPreferences;
  isMuted?: boolean;
  createdAt: string;
}

export interface TeamRefDTO {
  id: string;
  name: string;
  shortName: string;
  logoUrl?: string;
  color?: string;
}

export interface InningsScoreDTO {
  innings: number;
  battingTeamId: string;
  battingTeamShort: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  isCompleted: boolean;
}

export interface ExtrasBreakdownDTO {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  penaltyRuns: number;
  total: number;
}

export interface MatchDTO {
  id: string;
  provider: string;
  providerMatchId?: string;
  sourceType: MatchSourceType;
  title: string;
  series: string;
  format: MatchFormat;
  oversPerInnings: number;
  teams: [TeamRefDTO, TeamRefDTO];
  venue: string;
  startTime: string;
  status: MatchStatus;
  statusNote?: string;
  currentInnings: number;
  currentScore: InningsScoreDTO | null;
  inningsScores: InningsScoreDTO[];
  target?: number | null;
  requiredRunRate?: number | null;
  runsRequired?: number | null;
  ballsRemaining?: number | null;
  currentCycle: number;
  lastSeq: number;
  dataGranularity: 'ball_by_ball' | 'snapshot_only';
  isDelayed?: boolean;
  providerUpdatedAt?: string | null;
  lastSyncedAt?: string | null;
  predictionAvailability: {
    enabled: boolean;
    reason?: string;
    targetInnings?: number;
    targetOver?: number; // zero-based internally
    displayTargetOver?: number; // 1-based for UI
  };
  simulatorState?: {
    running: boolean;
    intervalMs: number;
    phase: 'innings1' | 'innings_break' | 'innings2' | 'match_end';
    nextCycleAt?: string | null;
  };
  winnerTeamId?: string | null;
  resultText?: string | null;
  isEnabled?: boolean;
}

export interface BallDTO {
  matchId: string;
  cycle: number;
  seq: number;
  providerEventId?: string;
  innings: number;
  overNumber: number; // zero-based (0 = Over 1)
  deliveryNumber: number; // 1-based legal ball index in over (or sequence within over)
  displayOver: string; // e.g., "0.1" .. "0.6"
  battingTeamId: string;
  bowlingTeamId: string;
  batterId: string;
  batterName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  bowlerId: string;
  bowlerName: string;
  batterRuns: number;
  extras: ExtrasBreakdownDTO;
  totalRuns: number;
  extraType: ExtraType;
  isLegalDelivery: boolean;
  isWicket: boolean;
  dismissedPlayerId?: string | null;
  dismissedPlayerName?: string | null;
  dismissalType?: DismissalType | null;
  fielderName?: string | null;
  commentaryText?: string;
  commentaryType?: CommentaryGenerationType;
  scriptBallId?: string | null;
  scoreAfter: {
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
  };
  timestamp: string;
}

export interface BatterStatDTO {
  playerId: string;
  name: string;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalText: string;
  isOnStrike?: boolean;
  battingOrder: number;
}

export interface BowlerStatDTO {
  playerId: string;
  name: string;
  legalBalls: number;
  overs: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
}

export interface PartnershipDTO {
  wicketNumber: number;
  batter1Id: string;
  batter1Name: string;
  batter1Runs: number;
  batter1Balls: number;
  batter2Id: string;
  batter2Name: string;
  batter2Runs: number;
  batter2Balls: number;
  runs: number;
  balls: number;
  isActive: boolean;
}

export interface FallOfWicketDTO {
  wicketNumber: number;
  score: number;
  overs: string;
  batterId: string;
  batterName: string;
  dismissalText: string;
}

export interface InningsScorecardDTO {
  innings: number;
  battingTeam: TeamRefDTO;
  bowlingTeam: TeamRefDTO;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: ExtrasBreakdownDTO;
  batters: BatterStatDTO[];
  bowlers: BowlerStatDTO[];
  partnerships: PartnershipDTO[];
  fallOfWickets: FallOfWicketDTO[];
  didNotBat: { playerId: string; name: string }[];
}

export interface ScorecardDTO {
  matchId: string;
  cycle: number;
  lastSeq: number;
  dataGranularity: 'ball_by_ball' | 'snapshot_only';
  innings: InningsScorecardDTO[];
  currentBatters: BatterStatDTO[];
  currentBowler: BowlerStatDTO | null;
  currentPartnership: PartnershipDTO | null;
  recentDeliveries: BallDTO[];
  topScorer: { playerId: string; name: string; runs: number; ballsFaced: number; teamShort: string } | null;
  highestWicketTaker: { playerId: string; name: string; wickets: number; runsConceded: number; overs: string; teamShort: string } | null;
  target: number | null;
  runsRequired: number | null;
  ballsRemaining: number | null;
  requiredRunRate: number | null;
  resultText: string | null;
  updatedAt: string;
}

export interface AnalyticsDTO {
  matchId: string;
  cycle: number;
  runsPerOver: {
    innings: number;
    over: number; // 1-based display label
    runs: number;
    wickets: number;
    cumulativeRuns: number;
    teamShort: string;
  }[];
  boundaryDistribution: {
    innings: number;
    teamShort: string;
    dots: number;
    ones: number;
    twos: number;
    threes: number;
    fours: number;
    sixes: number;
    extras: number;
  }[];
  wicketsTimeline: {
    innings: number;
    over: string;
    score: number;
    wicketNumber: number;
    batterName: string;
    teamShort: string;
  }[];
  momentum: {
    label: string;
    innings: number;
    over: number;
    momentumScore: number; // descriptive index based on recent run rate & wickets
    runRateLast3: number;
    wicketsLast3: number;
  }[];
  winEstimate: {
    available: boolean;
    disclaimer: string;
    team1Chance?: number;
    team2Chance?: number;
    team1Short?: string;
    team2Short?: string;
  };
  updatedAt: string;
}

export interface PredictionDTO {
  id: string;
  userId: string;
  matchId: string;
  cycle: number;
  innings: number;
  over: number; // zero-based internally
  displayOver: number; // 1-based
  bucket: PredictionBucket;
  status: PredictionStatus;
  actualRuns?: number | null;
  actualBucket?: PredictionBucket | null;
  points: number;
  createdAt: string;
  scoredAt?: string | null;
}

export interface LeaderboardEntryDTO {
  rank: number;
  userId: string;
  name: string;
  avatar?: string;
  totalPoints: number;
  predictions: number;
  exactCount: number;
  adjacentCount: number;
  accuracy: number;
  streak: number;
}

export interface ChatMessageDTO {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  userRole?: UserRole;
  text: string;
  moderationStatus: ModerationStatus;
  moderationReason?: string;
  timestamp: string;
  reactions?: Record<string, number>;
}

export interface CommentaryEntryDTO {
  id: string;
  matchId: string;
  cycle: number;
  ballSeq: number;
  displayOver: string;
  innings: number;
  totalRuns: number;
  isWicket: boolean;
  isBoundary: boolean;
  isExtra: boolean;
  batterName: string;
  bowlerName: string;
  text: string;
  generationType: CommentaryGenerationType;
  timestamp: string;
}

export interface NotificationDTO {
  id: string;
  userId: string;
  matchId?: string;
  type: NotificationType;
  title: string;
  message: string;
  readAt?: string | null;
  createdAt: string;
}

export interface MatchInsightDTO {
  id: string;
  type: 'situation' | 'last_five' | 'highlights' | 'batting' | 'bowling' | 'innings_break' | 'match_result';
  title: string;
  content: string;
  bullets?: string[];
  generationType: 'ai' | 'fallback';
  generatedAt: string;
  seq: number;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type WsServerEvent =
  | {
      type: 'ball';
      seq: number;
      matchId: string;
      cycle: number;
      data: BallDTO;
    }
  | {
      type: 'score_snapshot';
      eventId: string;
      matchId: string;
      cycle: number;
      seq: number;
      data: Partial<MatchDTO>;
    }
  | {
      type: 'commentary';
      eventId: string;
      matchId: string;
      cycle: number;
      ballSeq: number;
      data: CommentaryEntryDTO;
    }
  | {
      type: 'chat';
      eventId: string;
      matchId: string;
      data: ChatMessageDTO;
    }
  | {
      type: 'chat_removed';
      eventId: string;
      matchId: string;
      data: { messageId: string };
    }
  | {
      type: 'reaction';
      eventId: string;
      matchId: string;
      data: { targetEventId: string; counts: Record<string, number> };
    }
  | {
      type: 'prediction_result';
      eventId: string;
      matchId: string;
      cycle: number;
      data: { innings: number; over: number; actualRuns: number; actualBucket: PredictionBucket; scoredCount: number };
    }
  | {
      type: 'leaderboard';
      eventId: string;
      matchId: string;
      data: LeaderboardEntryDTO[];
    }
  | {
      type: 'innings_end';
      eventId: string;
      matchId: string;
      cycle: number;
      seq: number;
      data: { innings: number; score: InningsScoreDTO; target: number };
    }
  | {
      type: 'match_end';
      eventId: string;
      matchId: string;
      cycle: number;
      seq: number;
      data: { winnerTeamId?: string | null; resultText: string; nextCycleAt?: string };
    }
  | {
      type: 'notification';
      eventId: string;
      matchId?: string;
      data: NotificationDTO;
    }
  | {
      type: 'match_status';
      eventId: string;
      matchId: string;
      data: {
        status: MatchStatus;
        cycle: number;
        simulatorRunning?: boolean;
        phase?: string;
        viewers?: number;
        isDelayed?: boolean;
        lastSyncedAt?: string | null;
      };
    }
  | {
      type: 'replay_start';
      matchId: string;
      fromSeq: number;
      toSeq: number;
    }
  | {
      type: 'replay_end';
      matchId: string;
      highWaterSeq: number;
      replayedCount: number;
    }
  | {
      type: 'pong';
      ts: number;
    }
  | {
      type: 'error';
      code: string;
      message: string;
    };

export type MatchVideoType = 'live' | 'full_replay' | 'highlights';

export interface MatchVideoDTO {
  id: string;
  matchId: string;
  broadcasterName: string;
  title?: string;
  videoType: MatchVideoType;
  watchUrl: string;
  embedUrl: string | null;
  embedAuthorized: boolean;
  regions: string[];
  subscriptionRequired: boolean;
  authNote?: string;
  verified: boolean;
  verifiedAt: string;
  source: 'provider' | 'admin_verified';
}

export interface MatchVideosResponseDTO {
  matchId: string;
  videos: MatchVideoDTO[];
  providerSupportsVideo: boolean;
  note: string;
}
