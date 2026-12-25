import mongoose, { Schema, type Document } from 'mongoose';
import type {
  CommentaryGenerationType,
  DismissalType,
  ExtrasBreakdownDTO,
  ExtraType,
} from '@krikbuzz/shared';

export interface IBall extends Document {
  matchId: string;
  cycle: number;
  seq: number;
  providerEventId?: string | null;
  innings: number;
  overNumber: number;
  deliveryNumber: number;
  displayOver: string;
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
  scriptBallId?: string | null;
  commentaryText: string;
  commentaryType: CommentaryGenerationType;
  commentaryStatus: 'fallback' | 'ai' | 'provider';
  revision: number;
  scoreAfter: {
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
  };
  timestamp: Date;
}

const ballSchema = new Schema<IBall>(
  {
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true, index: true },
    seq: { type: Number, required: true },
    providerEventId: { type: String, default: undefined },
    innings: { type: Number, required: true },
    overNumber: { type: Number, required: true },
    deliveryNumber: { type: Number, required: true },
    displayOver: { type: String, required: true },
    battingTeamId: { type: String, required: true },
    bowlingTeamId: { type: String, required: true },
    batterId: { type: String, required: true },
    batterName: { type: String, required: true },
    nonStrikerId: { type: String, required: true },
    nonStrikerName: { type: String, required: true },
    bowlerId: { type: String, required: true },
    bowlerName: { type: String, required: true },
    batterRuns: { type: Number, required: true, default: 0 },
    extras: {
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      byes: { type: Number, default: 0 },
      legByes: { type: Number, default: 0 },
      penaltyRuns: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    totalRuns: { type: Number, required: true },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'no_ball', 'bye', 'leg_bye', 'penalty'],
      default: 'none',
    },
    isLegalDelivery: { type: Boolean, required: true },
    isWicket: { type: Boolean, default: false },
    dismissedPlayerId: { type: String, default: null },
    dismissedPlayerName: { type: String, default: null },
    dismissalType: {
      type: String,
      enum: [
        'bowled',
        'caught',
        'lbw',
        'run_out',
        'stumped',
        'hit_wicket',
        'retired_out',
        'obstructing_field',
        'timed_out',
        null,
      ],
      default: null,
    },
    fielderName: { type: String, default: null },
    scriptBallId: { type: String, default: null, index: true },
    commentaryText: { type: String, default: '' },
    commentaryType: { type: String, enum: ['ai', 'fallback', 'provider'], default: 'fallback' },
    commentaryStatus: { type: String, enum: ['fallback', 'ai', 'provider'], default: 'fallback' },
    revision: { type: Number, default: 1 },
    scoreAfter: {
      runs: { type: Number, required: true },
      wickets: { type: Number, required: true },
      legalBalls: { type: Number, required: true },
      overs: { type: String, required: true },
    },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, overNumber: 1 });
ballSchema.index(
  { matchId: 1, providerEventId: 1 },
  { unique: true, partialFilterExpression: { providerEventId: { $type: 'string' } } }
);

export const Ball = mongoose.models.Ball || mongoose.model<IBall>('Ball', ballSchema);
