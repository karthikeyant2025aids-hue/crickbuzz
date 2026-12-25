import mongoose, { Schema, type Document } from 'mongoose';
import type { AchievementDTO, NotificationPreferences, UserRole } from '@krikbuzz/shared';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  avatar?: string;
  favouriteTeams: string[];
  totalPoints: number;
  predictionStats: {
    total: number;
    exact: number;
    adjacent: number;
    currentStreak: number;
    bestStreak: number;
  };
  achievements: AchievementDTO[];
  notificationPreferences: NotificationPreferences;
  isMuted: boolean;
  mutedUntil?: Date | null;
  muteReason?: string | null;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const achievementSchema = new Schema<AchievementDTO>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    icon: { type: String, required: true },
    unlockedAt: { type: String, required: true },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan', index: true },
    avatar: { type: String, default: '' },
    favouriteTeams: { type: [String], default: [] },
    totalPoints: { type: Number, default: 0, index: true },
    predictionStats: {
      total: { type: Number, default: 0 },
      exact: { type: Number, default: 0 },
      adjacent: { type: Number, default: 0 },
      currentStreak: { type: Number, default: 0 },
      bestStreak: { type: Number, default: 0 },
    },
    achievements: { type: [achievementSchema], default: [] },
    notificationPreferences: {
      matchStart: { type: Boolean, default: true },
      wickets: { type: Boolean, default: false },
      boundaries: { type: Boolean, default: false },
      inningsBreak: { type: Boolean, default: true },
      matchResult: { type: Boolean, default: true },
      predictions: { type: Boolean, default: true },
      achievements: { type: Boolean, default: true },
    },
    isMuted: { type: Boolean, default: false },
    mutedUntil: { type: Date, default: null },
    muteReason: { type: String, default: null },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userSchema.index({ totalPoints: -1, 'predictionStats.exact': -1 });

export const User = mongoose.models.User || mongoose.model<IUser>('User', userSchema);
