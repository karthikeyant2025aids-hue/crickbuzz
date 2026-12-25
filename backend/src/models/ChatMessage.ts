import mongoose, { Schema, type Document } from 'mongoose';
import type { ModerationStatus, UserRole } from '@krikbuzz/shared';

export interface IChatMessage extends Document {
  matchId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  userRole: UserRole;
  text: string;
  moderationStatus: ModerationStatus;
  moderationReason?: string;
  moderatedBy?: string;
  deletedAt?: Date | null;
  timestamp: Date;
}

const chatMessageSchema = new Schema<IChatMessage>(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    userAvatar: { type: String, default: '' },
    userRole: { type: String, enum: ['fan', 'admin'], default: 'fan' },
    text: { type: String, required: true, maxlength: 300 },
    moderationStatus: {
      type: String,
      enum: ['approved', 'rejected', 'held', 'removed'],
      default: 'approved',
      index: true,
    },
    moderationReason: { type: String, default: '' },
    moderatedBy: { type: String, default: '' },
    deletedAt: { type: Date, default: null },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

chatMessageSchema.index({ matchId: 1, moderationStatus: 1, timestamp: -1 });

export const ChatMessage =
  mongoose.models.ChatMessage || mongoose.model<IChatMessage>('ChatMessage', chatMessageSchema);
