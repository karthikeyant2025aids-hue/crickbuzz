import mongoose, { Schema, type Document } from 'mongoose';
import type { CommentaryGenerationType } from '@krikbuzz/shared';

export interface ICommentary extends Document {
  matchId: string;
  cycle: number;
  ballSeq: number;
  scriptBallId?: string | null;
  innings: number;
  displayOver: string;
  totalRuns: number;
  isWicket: boolean;
  isBoundary: boolean;
  isExtra: boolean;
  batterName: string;
  bowlerName: string;
  text: string;
  generationType: CommentaryGenerationType;
  language: string;
  createdAt: Date;
}

const commentarySchema = new Schema<ICommentary>(
  {
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true },
    ballSeq: { type: Number, required: true },
    scriptBallId: { type: String, default: null, index: true },
    innings: { type: Number, required: true },
    displayOver: { type: String, required: true },
    totalRuns: { type: Number, required: true },
    isWicket: { type: Boolean, default: false },
    isBoundary: { type: Boolean, default: false },
    isExtra: { type: Boolean, default: false },
    batterName: { type: String, required: true },
    bowlerName: { type: String, required: true },
    text: { type: String, required: true },
    generationType: { type: String, enum: ['ai', 'fallback', 'provider'], default: 'fallback' },
    language: { type: String, default: 'en' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

commentarySchema.index({ matchId: 1, ballSeq: -1 }, { unique: true });

export const Commentary =
  mongoose.models.Commentary || mongoose.model<ICommentary>('Commentary', commentarySchema);
