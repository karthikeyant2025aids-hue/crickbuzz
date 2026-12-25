import mongoose, { Schema, type Document } from 'mongoose';

export interface ITeam extends Document {
  teamId: string;
  name: string;
  shortName: string;
  logoUrl?: string;
  color?: string;
  providerId?: string;
  squadIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const teamSchema = new Schema<ITeam>(
  {
    teamId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true, maxlength: 10 },
    logoUrl: { type: String, default: '' },
    color: { type: String, default: '#087F5B' },
    providerId: { type: String, sparse: true, index: true },
    squadIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const Team = mongoose.models.Team || mongoose.model<ITeam>('Team', teamSchema);
