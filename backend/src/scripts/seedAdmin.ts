import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { User } from '../models/User.js';

async function seedAdmin() {
  if (!env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required to seed an admin user');
  }
  const email = (env.ADMIN_EMAIL || 'admin@krikbuzz.live').trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be set (min 8 chars) in environment');
  }

  await connectDatabase();
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = 'admin';
    existing.passwordHash = passwordHash;
    existing.name = env.ADMIN_NAME || existing.name;
    await existing.save();
    logger.info('Updated existing admin account', { email });
  } else {
    await User.create({
      name: env.ADMIN_NAME || 'Krikbuzz Admin',
      email,
      passwordHash,
      role: 'admin',
      tokenVersion: 0,
    });
    logger.info('Created admin account', { email });
  }

  await disconnectDatabase();
}

seedAdmin().catch((err) => {
  logger.error('Admin seed failed', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
