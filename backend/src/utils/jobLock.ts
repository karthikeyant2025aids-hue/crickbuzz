import crypto from 'node:crypto';
import { JobLock } from '../models/JobLock.js';

export const INSTANCE_ID = `kbz-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;

/**
 * Acquires or renews a lease lock in MongoDB atomically.
 * Returns the fencing token if acquired, or null if another live owner holds the lock.
 */
export async function acquireOrRenewLock(
  jobName: string,
  ttlMs: number,
  owner: string = INSTANCE_ID
): Promise<number | null> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);

  // Try to renew existing lease owned by us OR steal an expired lease atomically
  try {
    const doc = await JobLock.findOneAndUpdate(
      {
        jobName,
        $or: [{ owner }, { expiresAt: { $lte: now } }],
      },
      {
        $set: { owner, expiresAt },
        $inc: { fencingToken: 1 },
      },
      { returnDocument: 'after', upsert: true }
    );
    return doc ? doc.fencingToken : null;
  } catch (err: unknown) {
    // Duplicate key error means another instance holds a non-expired lock
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      return null;
    }
    throw err;
  }
}

export async function releaseLock(jobName: string, owner: string = INSTANCE_ID): Promise<void> {
  await JobLock.deleteOne({ jobName, owner }).catch(() => undefined);
}
