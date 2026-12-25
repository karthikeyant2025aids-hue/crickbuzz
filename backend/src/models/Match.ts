import mongoose, { Schema, type Document } from 'mongoose';
import type {
  InningsScoreDTO,
  MatchFormat,
  MatchSourceType,
  MatchStatus,
  TeamRefDTO,
} from '@krikbuzz/shared';

export interface IMatch extends Document {
  matchId: string;
  provider: string;
  providerMatchId?: string | null;
  sourceType: MatchSourceType;
  title: string;
  series: string;
  format: MatchFormat;
  oversPerInnings: number;
  teams: [TeamRefDTO, TeamRefDTO];
  venue: string;
  startTime: Date;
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
  isDelayed: boolean;
  providerUpdatedAt?: Date | null;
  lastSyncedAt?: Date | null;
  simulatorState?: {
    running: boolean;
    intervalMs: number;
    phase: 'innings1' | 'innings_break' | 'innings2' | 'match_end';
    scriptIndex: number;
    inningsBreakTicksRemaining: number;
    matchEndTicksRemaining: number;
    nextCycleAt?: Date | null;
    lastTickAt?: Date | null;
  };
  predictionAvailability: {
    enabled: boolean;
    reason?: string;
    targetInnings?: number;
    targetOver?: number;
  };
  winnerTeamId?: string | null;
  resultText?: string | null;
  isEnabled: boolean;
  rawSnapshotScorecard?: unknown;
  createdAt: Date;
  updatedAt: Date;
}

const teamRefSchema = new Schema<TeamRefDTO>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    logoUrl: { type: String, default: '' },
    color: { type: String, default: '#087F5B' },
  },
  { _id: false }
);

const inningsScoreSchema = new Schema<InningsScoreDTO>(
  {
    innings: { type: Number, required: true },
    battingTeamId: { type: String, required: true },
    battingTeamShort: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: Number, default: 0 },
    isCompleted: { type: Boolean, default: false },
  },
  { _id: false }
);

const matchSchema = new Schema<IMatch>(
  {
    matchId: { type: String, required: true, unique: true, index: true },
    provider: { type: String, required: true, default: 'demo-simulator' },
    providerMatchId: { type: String, default: undefined },
    sourceType: { type: String, enum: ['demo', 'real'], required: true, index: true },
    title: { type: String, required: true, trim: true },
    series: { type: String, required: true, trim: true, index: true },
    format: { type: String, enum: ['t20', 'odi', 'test', 't10', 'other'], default: 't20', index: true },
    oversPerInnings: { type: Number, default: 20 },
    teams: { type: [teamRefSchema], required: true },
    venue: { type: String, required: true, default: 'TBD' },
    startTime: { type: Date, required: true, default: Date.now, index: true },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'completed', 'abandoned'],
      default: 'upcoming',
      index: true,
    },
    statusNote: { type: String, default: '' },
    currentInnings: { type: Number, default: 1 },
    currentScore: { type: inningsScoreSchema, default: null },
    inningsScores: { type: [inningsScoreSchema], default: [] },
    target: { type: Number, default: null },
    requiredRunRate: { type: Number, default: null },
    runsRequired: { type: Number, default: null },
    ballsRemaining: { type: Number, default: null },
    currentCycle: { type: Number, default: 1 },
    lastSeq: { type: Number, default: 0 },
    dataGranularity: {
      type: String,
      enum: ['ball_by_ball', 'snapshot_only'],
      default: 'ball_by_ball',
    },
    isDelayed: { type: Boolean, default: false },
    providerUpdatedAt: { type: Date, default: null },
    lastSyncedAt: { type: Date, default: null },
    simulatorState: {
      running: { type: Boolean, default: false },
      intervalMs: { type: Number, default: 3000 },
      phase: {
        type: String,
        enum: ['innings1', 'innings_break', 'innings2', 'match_end'],
        default: 'innings1',
      },
      scriptIndex: { type: Number, default: 0 },
      inningsBreakTicksRemaining: { type: Number, default: 0 },
      matchEndTicksRemaining: { type: Number, default: 0 },
      nextCycleAt: { type: Date, default: null },
      lastTickAt: { type: Date, default: null },
    },
    predictionAvailability: {
      enabled: { type: Boolean, default: false },
      reason: { type: String, default: '' },
      targetInnings: { type: Number },
      targetOver: { type: Number },
    },
    winnerTeamId: { type: String, default: null },
    resultText: { type: String, default: null },
    isEnabled: { type: Boolean, default: true },
    rawSnapshotScorecard: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

matchSchema.index(
  { provider: 1, providerMatchId: 1 },
  { unique: true, partialFilterExpression: { providerMatchId: { $type: 'string' } } }
);
matchSchema.index({ status: 1, sourceType: 1, startTime: -1 });

export const Match = mongoose.models.Match || mongoose.model<IMatch>('Match', matchSchema);
