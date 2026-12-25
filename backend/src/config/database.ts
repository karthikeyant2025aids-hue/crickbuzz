import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

let isConnected = false;

export async function connectDatabase(uriOverride?: string): Promise<boolean> {
  const uri = uriOverride ?? env.MONGODB_URI;
  if (!uri) {
    logger.warn('MONGODB_URI not configured; database connection skipped');
    return false;
  }
  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return true;
  }
  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 20,
    });
    isConnected = true;
    logger.info('Connected to MongoDB');
    mongoose.connection.on('disconnected', () => {
      isConnected = false;
      logger.warn('MongoDB disconnected');
    });
    mongoose.connection.on('reconnected', () => {
      isConnected = true;
      logger.info('MongoDB reconnected');
    });
    return true;
  } catch (err) {
    isConnected = false;
    logger.error('Failed to connect to MongoDB', {
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
    logger.info('Disconnected from MongoDB');
  }
}

export function isDatabaseReady(): boolean {
  return isConnected && mongoose.connection.readyState === 1;
}
