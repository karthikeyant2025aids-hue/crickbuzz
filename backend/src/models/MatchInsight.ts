import mongoose, { Schema, type Document } from 'mongoose';

export interface IMatchInsight extends Document {
  matchId: string;
  cycle: number;
  type: 'situation' | 'last_five' | 'highlights' | 'batting' | 'bowling' | 'innings_break' | 'match_result';
  title: string;
  content: string;
  bullets: string[];
  generationType: 'ai' | 'fallback';
  seq: number;
  generatedAt: Date;
}

const matchInsightSchema = new Schema<IMatchInsight>(
  {
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true },
    type: {
      type: String,
      enum: ['situation', 'last_five', 'highlights', 'batting', 'bowling', 'innings_break', 'match_result'],
      required: true,
    },
    title: { type: String, required: true },
    content: { type: String, required: true },
    bullets: { type: [String], default: [] },
    generationType: { type: String, enum: ['ai', 'fallback'], default: 'fallback' },
    seq: { type: Number, required: true },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

matchInsightSchema.index({ matchId: 1, cycle: 1, type: 1 }, { unique: true });

export const MatchInsight =
  mongoose.models.MatchInsight || mongoose.model<IMatchInsight>('MatchInsight', matchInsightSchema);
