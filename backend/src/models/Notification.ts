import mongoose, { Schema, type Document } from 'mongoose';
import type { NotificationType } from '@krikbuzz/shared';

export interface INotification extends Document {
  userId: string;
  matchId?: string;
  dedupKey?: string;
  type: NotificationType;
  title: string;
  message: string;
  readAt?: Date | null;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: String, required: true, index: true },
    matchId: { type: String, default: '' },
    dedupKey: { type: String, sparse: true },
    type: {
      type: String,
      enum: [
        'match_start',
        'wicket',
        'boundary',
        'innings_break',
        'match_result',
        'prediction_scored',
        'achievement',
      ],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index(
  { userId: 1, dedupKey: 1 },
  { unique: true, partialFilterExpression: { dedupKey: { $type: 'string' } } }
);

export const Notification =
  mongoose.models.Notification || mongoose.model<INotification>('Notification', notificationSchema);
