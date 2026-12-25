import mongoose, { Schema, type Document } from 'mongoose';

export interface IPlayer extends Document {
  playerId: string;
  name: string;
  teamId: string;
  role: 'batter' | 'bowler' | 'allrounder' | 'wicketkeeper';
  battingStyle?: string;
  bowlingStyle?: string;
  imageUrl?: string;
  providerId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const playerSchema = new Schema<IPlayer>(
  {
    playerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    teamId: { type: String, required: true, index: true },
    role: {
      type: String,
      enum: ['batter', 'bowler', 'allrounder', 'wicketkeeper'],
      default: 'allrounder',
    },
    battingStyle: { type: String, default: '' },
    bowlingStyle: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    providerId: { type: String, sparse: true, index: true },
  },
  { timestamps: true }
);

export const Player = mongoose.models.Player || mongoose.model<IPlayer>('Player', playerSchema);
