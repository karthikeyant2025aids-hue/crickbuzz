import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { acquireOrRenewLock, releaseLock } from '../../utils/jobLock.js';
import { ensureDemoMatchSeeded, runSimulatorTick } from './simulator.service.js';

const LOCK_NAME = 'demo-simulator-scheduler';
let timer: NodeJS.Timeout | null = null;
let ticking = false;

export async function startSimulatorScheduler(): Promise<void> {
  if (timer) return;
  await ensureDemoMatchSeeded();

  const intervalMs = env.SIMULATOR_INTERVAL_MS;
  const leaseTtlMs = Math.max(10_000, intervalMs * 3);

  timer = setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      // Atomic distributed lease prevents duplicate balls across multiple instances
      const token = await acquireOrRenewLock(LOCK_NAME, leaseTtlMs);
      if (!token) return;
      await runSimulatorTick();
    } catch (err) {
      logger.warn('Simulator tick failed', {
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      ticking = false;
    }
  }, intervalMs);
  timer.unref();

  logger.info('Demo simulator scheduler started', {
    intervalMs,
    autoRun: env.SIMULATOR_ENABLED,
  });
}

export async function stopSimulatorScheduler(): Promise<void> {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  await releaseLock(LOCK_NAME);
}
