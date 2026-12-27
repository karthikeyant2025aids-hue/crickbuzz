import { env } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';
import { Match } from '../../../models/Match.js';
import { ProviderSyncState } from '../../../models/ProviderSyncState.js';
import { acquireOrRenewLock, releaseLock } from '../../../utils/jobLock.js';
import { toMatchDTO } from '../../../utils/mappers.js';
import { broadcastToMatch } from '../../websocket/broadcaster.js';
import { cricketProvider } from './cricketData.provider.js';
import type { CricketDataProvider, NormalizedProviderMatch } from './cricketProvider.interface.js';
import { normalizeCricApiScorecard } from './providerNormalizer.js';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

let pollTimer: NodeJS.Timeout | null = null;
let lastSyncSummary: {
  configured: boolean;
  status: string;
  requestsUsedToday: number;
  requestBudget: number;
  lastSuccessfulSync: string | null;
  lastError: string | null;
  syncedMatches: number;
} = {
  configured: false,
  status: 'disabled',
  requestsUsedToday: 0,
  requestBudget: env.CRICKET_DAILY_REQUEST_BUDGET,
  lastSuccessfulSync: null,
  lastError: null,
  syncedMatches: 0,
};

export async function getProviderStatus() {
  const configured = cricketProvider.isConfigured();
  const state = await ProviderSyncState.findOne({
    provider: cricketProvider.name,
    matchId: '__global__',
  }).lean<{
    date?: string;
    requestsUsedToday?: number;
    requestBudget?: number;
    status?: string;
    lastSuccessfulSync?: Date | null;
    lastAttemptAt?: Date | null;
    consecutiveFailures?: number;
    circuitOpenUntil?: Date | null;
    lastError?: string | null;
  } | null>();

  const today = todayKey();
  const usedToday = state && state.date === today ? state.requestsUsedToday : 0;

  return {
    provider: cricketProvider.name,
    configured,
    status: !configured ? 'unconfigured' : state?.status || 'idle',
    requestsUsedToday: usedToday,
    requestBudget: state?.requestBudget ?? env.CRICKET_DAILY_REQUEST_BUDGET,
    lastSuccessfulSync: state?.lastSuccessfulSync ? state.lastSuccessfulSync.toISOString() : null,
    lastAttemptAt: state?.lastAttemptAt ? state.lastAttemptAt.toISOString() : null,
    consecutiveFailures: state?.consecutiveFailures ?? 0,
    circuitOpenUntil: state?.circuitOpenUntil ? state.circuitOpenUntil.toISOString() : null,
    lastError: state?.lastError ?? null,
    pollIntervalMs: env.CRICKET_POLL_INTERVAL_MS,
    note: configured
      ? 'Real matches use paginated CricketData.org v1 score snapshots (/currentMatches + /matches) with budget-aware /match_scorecard caching (10 hits/call). Free tier: 100 hits/day, delayed snapshots, no live ball-by-ball feed.'
      : 'CRICKET_API_KEY not configured. Always-live demo simulator remains fully operational.',
    lastSyncSummary,
  };
}

export async function syncRealMatches(
  provider: CricketDataProvider = cricketProvider
): Promise<{ ok: boolean; syncedMatches: number; reason?: string }> {
  if (!provider.isConfigured()) {
    return { ok: false, syncedMatches: 0, reason: 'CRICKET_API_KEY not configured' };
  }

  const token = await acquireOrRenewLock('cricket-provider-sync', 45_000);
  if (!token) {
    return { ok: false, syncedMatches: 0, reason: 'Another instance is currently syncing' };
  }

  const today = todayKey();
  try {
    let state = await ProviderSyncState.findOne({
      provider: provider.name,
      matchId: '__global__',
    });

    if (!state) {
      state = await ProviderSyncState.create({
        provider: provider.name,
        matchId: '__global__',
        date: today,
        requestsUsedToday: 0,
        requestBudget: env.CRICKET_DAILY_REQUEST_BUDGET,
        status: 'idle',
      });
    }

    if (state.date !== today) {
      state.date = today;
      state.requestsUsedToday = 0;
    }

    if (state.circuitOpenUntil && state.circuitOpenUntil.getTime() > Date.now()) {
      return {
        ok: false,
        syncedMatches: 0,
        reason: `Circuit breaker open until ${state.circuitOpenUntil.toISOString()}`,
      };
    }

    if (state.requestsUsedToday >= state.requestBudget) {
      state.status = 'quota_exhausted';
      state.lastError = 'Daily request budget reached';
      await state.save();
      await Match.updateMany({ sourceType: 'real', status: 'live' }, { $set: { isDelayed: true } });
      return { ok: false, syncedMatches: 0, reason: 'Daily request budget reached' };
    }

    state.lastAttemptAt = new Date();
    state.requestsUsedToday += 1;
    await state.save();

    const currentMatches = await provider.fetchCurrentMatches();
    let fixtureMatches: NormalizedProviderMatch[] = [];
    // Sync quota accurately from provider info when available
    const syncQuota = () => {
      if (provider === cricketProvider) {
        const info = cricketProvider.getLastQuotaInfo();
        if (info?.hitsToday !== undefined) {
          state!.requestsUsedToday = Math.max(state!.requestsUsedToday, info.hitsToday);
        }
        if (info?.hitsLimit !== undefined && info.hitsLimit > 0) {
          state!.requestBudget = Math.min(info.hitsLimit, Math.max(env.CRICKET_DAILY_REQUEST_BUDGET, 1));
        }
      }
    };
    syncQuota();

    // Fetch upcoming fixtures within budget (skip if budget almost exhausted)
    if (state.requestsUsedToday < state.requestBudget) {
      try {
        state.requestsUsedToday += 1;
        await state.save();
        const rawFixtures = await provider.fetchFixtures();
        fixtureMatches = rawFixtures.filter((m) => m.status === 'upcoming');
        syncQuota();
      } catch {
        // Non-fatal: currentMatches already succeeded
      }
    }
    const mergedMap = new Map<string, NormalizedProviderMatch>();
    for (const m of [...fixtureMatches, ...currentMatches]) {
      mergedMap.set(m.providerMatchId, m);
    }
    const syncedCount = await upsertProviderMatches(Array.from(mergedMap.values()));

    // Budget-aware real scorecard caching for the top live match(es) (/match_scorecard costs 10 hits)
    const remainingBudget = state.requestBudget - state.requestsUsedToday;
    if (remainingBudget >= 25) {
      const liveFantasy = currentMatches.filter((m) => m.status === 'live' && m.fantasyEnabled);
      for (const lm of liveFantasy.slice(0, 1)) {
        const matchId = `real-${lm.providerMatchId}`;
        const doc = await Match.findOne({ matchId });
        if (!doc) continue;
        const rawSc = doc.rawSnapshotScorecard as { updatedAt?: string; innings?: unknown[] } | null;
        const ageMs = rawSc?.updatedAt ? Date.now() - new Date(rawSc.updatedAt).getTime() : Infinity;
        const hasScorecard = Boolean(rawSc && Array.isArray(rawSc.innings) && rawSc.innings.length > 0);
        if (!hasScorecard || ageMs >= 10 * 60_000) {
          try {
            const rawCard = await provider.fetchScorecard(lm.providerMatchId);
            const normalized = normalizeCricApiScorecard(rawCard, {
              matchId: doc.matchId,
              currentCycle: doc.currentCycle,
              lastSeq: doc.lastSeq,
              teams: doc.teams,
              inningsScores: doc.inningsScores || [],
              resultText: doc.resultText ?? null,
            });
            if (normalized) {
              doc.rawSnapshotScorecard = normalized;
              doc.lastSyncedAt = new Date();
              doc.lastSeq = (doc.lastSeq || 0) + 1;
              await doc.save();
              broadcastToMatch(matchId, {
                type: 'score_snapshot',
                eventId: `snap-${matchId}-${doc.lastSeq}`,
                matchId,
                cycle: doc.currentCycle,
                seq: doc.lastSeq,
                data: toMatchDTO(doc),
              });
            }
            syncQuota();
          } catch (scErr) {
            logger.warn('Optional live scorecard fetch skipped', {
              matchId,
              error: scErr instanceof Error ? scErr.message : String(scErr),
            });
          }
        }
      }
    }

    state.lastSuccessfulSync = new Date();
    state.consecutiveFailures = 0;
    state.circuitOpenUntil = null;
    state.lastError = null;
    state.status = 'ok';
    await state.save();

    lastSyncSummary = {
      configured: true,
      status: 'ok',
      requestsUsedToday: state.requestsUsedToday,
      requestBudget: state.requestBudget,
      lastSuccessfulSync: state.lastSuccessfulSync.toISOString(),
      lastError: null,
      syncedMatches: syncedCount,
    };

    return { ok: true, syncedMatches: syncedCount };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn('Real cricket provider sync failed', { error: message });

    const state = await ProviderSyncState.findOne({
      provider: provider.name,
      matchId: '__global__',
    });
    if (state) {
      state.consecutiveFailures += 1;
      state.lastError = message;
      state.status = 'degraded';
      if (state.consecutiveFailures >= 3) {
        const backoffMin = Math.min(30, Math.pow(2, state.consecutiveFailures - 2) * 2);
        state.circuitOpenUntil = new Date(Date.now() + backoffMin * 60_000);
      }
      await state.save();
    }

    // Mark live real matches as delayed
    await Match.updateMany({ sourceType: 'real', status: 'live' }, { $set: { isDelayed: true } });

    return { ok: false, syncedMatches: 0, reason: message };
  } finally {
    await releaseLock('cricket-provider-sync');
  }
}

export async function upsertProviderMatches(matches: NormalizedProviderMatch[]): Promise<number> {
  let count = 0;
  for (const m of matches) {
    const matchId = `real-${m.providerMatchId}`;
    const existing = await Match.findOne({ matchId });
    const now = new Date();
    const scoreChanged =
      !existing ||
      JSON.stringify(existing.currentScore) !== JSON.stringify(m.currentScore) ||
      existing.status !== m.status;

    const updated = await Match.findOneAndUpdate(
      { matchId },
      {
        $set: {
          provider: m.provider,
          providerMatchId: m.providerMatchId,
          sourceType: 'real',
          title: m.title,
          series: m.series,
          format: m.format,
          oversPerInnings: m.oversPerInnings,
          teams: m.teams,
          venue: m.venue,
          startTime: m.startTime,
          status: m.status,
          statusNote: m.statusNote || '',
          currentInnings: m.currentInnings,
          currentScore: m.currentScore,
          inningsScores: m.inningsScores,
          dataGranularity: m.dataGranularity,
          isDelayed: false,
          providerUpdatedAt: m.providerUpdatedAt,
          lastSyncedAt: now,
          resultText: m.status === 'completed' ? m.statusNote || 'Match completed' : null,
          predictionAvailability: {
            enabled: false,
            reason:
              'Next-over predictions are disabled for snapshot-only provider matches because ball-by-ball lock timing is unavailable.',
          },
        },
        $inc: scoreChanged ? { lastSeq: 1 } : {},
        $setOnInsert: {
          currentCycle: 1,
          isEnabled: true,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    if (updated && scoreChanged) {
      broadcastToMatch(matchId, {
        type: 'score_snapshot',
        eventId: `snap-${matchId}-${updated.lastSeq}`,
        matchId,
        cycle: updated.currentCycle,
        seq: updated.lastSeq,
        data: toMatchDTO(updated),
      });
    }
    count += 1;
  }
  return count;
}

export function startProviderScheduler(): void {
  if (pollTimer) return;
  if (!cricketProvider.isConfigured()) {
    logger.info('Real cricket provider scheduler idle (CRICKET_API_KEY not set)');
    return;
  }
  void syncRealMatches();
  pollTimer = setInterval(() => {
    void syncRealMatches();
  }, env.CRICKET_POLL_INTERVAL_MS);
  pollTimer.unref();
  logger.info('Real cricket provider scheduler started', {
    intervalMs: env.CRICKET_POLL_INTERVAL_MS,
    dailyBudget: env.CRICKET_DAILY_REQUEST_BUDGET,
  });
}

export function stopProviderScheduler(): void {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
