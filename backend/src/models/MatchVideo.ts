import mongoose, { Schema, type Document } from 'mongoose';
import type { MatchVideoType } from '@krikbuzz/shared';

export interface IMatchVideo extends Document {
  matchId: string;
  broadcasterName: string;
  title?: string;
  videoType: MatchVideoType;
  watchUrl: string;
  embedUrl?: string | null;
  embedAuthorized: boolean;
  regions: string[];
  subscriptionRequired: boolean;
  authNote?: string;
  verified: boolean;
  verifiedAt: Date;
  source: 'provider' | 'admin_verified';
  createdBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const matchVideoSchema = new Schema<IMatchVideo>(
  {
    matchId: { type: String, required: true, index: true, trim: true },
    broadcasterName: { type: String, required: true, trim: true, maxlength: 80 },
    title: { type: String, default: '', trim: true, maxlength: 120 },
    videoType: {
      type: String,
      enum: ['live', 'full_replay', 'highlights'],
      required: true,
      index: true,
    },
    watchUrl: { type: String, required: true, trim: true },
    embedUrl: { type: String, default: null, trim: true },
    embedAuthorized: { type: Boolean, default: false },
    regions: { type: [String], default: ['GLOBAL'] },
    subscriptionRequired: { type: Boolean, default: false },
    authNote: { type: String, default: '', trim: true, maxlength: 240 },
    verified: { type: Boolean, default: true, index: true },
    verifiedAt: { type: Date, default: Date.now },
    source: {
      type: String,
      enum: ['provider', 'admin_verified'],
      default: 'admin_verified',
    },
    createdBy: { type: String, default: null },
  },
  { timestamps: true }
);

matchVideoSchema.index(
  { matchId: 1, broadcasterName: 1, videoType: 1, watchUrl: 1 },
  { unique: true }
);

export const MatchVideo =
  mongoose.models.MatchVideo || mongoose.model<IMatchVideo>('MatchVideo', matchVideoSchema);
