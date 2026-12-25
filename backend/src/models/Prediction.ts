import mongoose, { Schema, type Document } from 'mongoose';
import type { PredictionBucket, PredictionStatus } from '@krikbuzz/shared';

export interface IPrediction extends Document {
  userId: string;
  userName: string;
  matchId: string;
  cycle: number;
  innings: number;
  over: number; // zero-based internally
  bucket: PredictionBucket;
  status: PredictionStatus;
  actualRuns?: number | null;
  actualBucket?: PredictionBucket | null;
  points: number;
  createdAt: Date;
  scoredAt?: Date | null;
}

const predictionSchema = new Schema<IPrediction>(
  {
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    status: {
      type: String,
      enum: ['open', 'locked', 'scored', 'void'],
      default: 'open',
      index: true,
    },
    actualRuns: { type: Number, default: null },
    actualBucket: { type: String, enum: ['0-5', '6-10', '11+', null], default: null },
    points: { type: Number, default: 0 },
    scoredAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

predictionSchema.index(
  { userId: 1, matchId: 1, cycle: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, status: 1 });
predictionSchema.index({ matchId: 1, points: -1 });
predictionSchema.index({ scoredAt: -1, points: -1 });

export const Prediction =
  mongoose.models.Prediction || mongoose.model<IPrediction>('Prediction', predictionSchema);
