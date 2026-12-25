import mongoose, { Schema, type Document } from 'mongoose';
import type { ReactionType } from '@krikbuzz/shared';

export interface IReaction extends Document {
  userId: string;
  matchId: string;
  eventId: string;
  reactionType: ReactionType;
  createdAt: Date;
}

const reactionSchema = new Schema<IReaction>(
  {
    userId: { type: String, required: true },
    matchId: { type: String, required: true, index: true },
    eventId: { type: String, required: true },
    reactionType: {
      type: String,
      enum: ['six', 'wicket', 'great_shot', 'clap', 'fire', 'heart'],
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

reactionSchema.index({ userId: 1, matchId: 1, eventId: 1 }, { unique: true });
reactionSchema.index({ matchId: 1, eventId: 1, reactionType: 1 });

export const Reaction =
  mongoose.models.Reaction || mongoose.model<IReaction>('Reaction', reactionSchema);
