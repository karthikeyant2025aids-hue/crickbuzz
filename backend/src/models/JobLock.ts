import mongoose, { Schema, type Document } from 'mongoose';

export interface IJobLock extends Document {
  jobName: string;
  owner: string;
  expiresAt: Date;
  fencingToken: number;
  updatedAt: Date;
}

const jobLockSchema = new Schema<IJobLock>(
  {
    jobName: { type: String, required: true, unique: true, index: true },
    owner: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    fencingToken: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const JobLock =
  mongoose.models.JobLock || mongoose.model<IJobLock>('JobLock', jobLockSchema);
