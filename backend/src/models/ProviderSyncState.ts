import mongoose, { Schema, type Document } from 'mongoose';

export interface IProviderSyncState extends Document {
  provider: string;
  matchId: string; // '__global__' for list polling or specific matchId
  date: string; // YYYY-MM-DD UTC
  requestsUsedToday: number;
  requestBudget: number;
  cursor?: string;
  lastSuccessfulSync?: Date | null;
  lastAttemptAt?: Date | null;
  consecutiveFailures: number;
  circuitOpenUntil?: Date | null;
  lastError?: string | null;
  status: 'idle' | 'ok' | 'degraded' | 'disabled' | 'quota_exhausted';
  updatedAt: Date;
}

const providerSyncStateSchema = new Schema<IProviderSyncState>(
  {
    provider: { type: String, required: true },
    matchId: { type: String, required: true },
    date: { type: String, required: true },
    requestsUsedToday: { type: Number, default: 0 },
    requestBudget: { type: Number, default: 80 },
    cursor: { type: String, default: '' },
    lastSuccessfulSync: { type: Date, default: null },
    lastAttemptAt: { type: Date, default: null },
    consecutiveFailures: { type: Number, default: 0 },
    circuitOpenUntil: { type: Date, default: null },
    lastError: { type: String, default: null },
    status: {
      type: String,
      enum: ['idle', 'ok', 'degraded', 'disabled', 'quota_exhausted'],
      default: 'idle',
    },
  },
  { timestamps: true }
);

providerSyncStateSchema.index({ provider: 1, matchId: 1 }, { unique: true });

export const ProviderSyncState =
  mongoose.models.ProviderSyncState ||
  mongoose.model<IProviderSyncState>('ProviderSyncState', providerSyncStateSchema);
