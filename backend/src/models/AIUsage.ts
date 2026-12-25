import mongoose, { Schema, type Document } from 'mongoose';

export interface IAIUsage extends Document {
  date: string; // YYYY-MM-DD UTC
  feature: 'ask_match' | 'commentary' | 'moderation' | 'summary';
  provider: string;
  requestCount: number;
  successCount: number;
  failureCount: number;
  tokenUsage: number;
  status: string;
  updatedAt: Date;
}

const aiUsageSchema = new Schema<IAIUsage>(
  {
    date: { type: String, required: true },
    feature: {
      type: String,
      enum: ['ask_match', 'commentary', 'moderation', 'summary'],
      required: true,
    },
    provider: { type: String, required: true },
    requestCount: { type: Number, default: 0 },
    successCount: { type: Number, default: 0 },
    failureCount: { type: Number, default: 0 },
    tokenUsage: { type: Number, default: 0 },
    status: { type: String, default: 'ok' },
  },
  { timestamps: true }
);

aiUsageSchema.index({ date: 1, feature: 1, provider: 1 }, { unique: true });

export const AIUsage =
  mongoose.models.AIUsage || mongoose.model<IAIUsage>('AIUsage', aiUsageSchema);
