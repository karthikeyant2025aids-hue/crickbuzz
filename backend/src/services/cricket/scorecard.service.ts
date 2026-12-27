import type { AnalyticsDTO, ScorecardDTO } from '@krikbuzz/shared';
import { Ball } from '../../models/Ball.js';
import { Match } from '../../models/Match.js';
import { Player } from '../../models/Player.js';
import { ProviderSyncState } from '../../models/ProviderSyncState.js';
import { AppError } from '../../utils/errors.js';
import { toBallDTO } from '../../utils/mappers.js';
import { cricketProvider } from './providers/cricketData.provider.js';
import { normalizeCricApiScorecard } from './providers/providerNormalizer.js';
import { computeAnalytics, computeFullScorecard } from './scoreEngine.service.js';

interface CacheEntry<T> {
  seq: number;
  cycle: number;
  data: T;
  ts: number;
}

const scorecardCache = new Map<string, CacheEntry<ScorecardDTO>>();
const analyticsCache = new Map<string, CacheEntry<AnalyticsDTO>>();

export function invalidateMatchCaches(matchId: string): void {
  scorecardCache.delete(matchId);
  analyticsCache.delete(matchId);
}

export async function getMatchScorecard(matchId: string): Promise<ScorecardDTO> {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
  }

  // If snapshot-only real match, return stored real scorecard (or fetch once from provider within budget)
  if (match.dataGranularity === 'snapshot_only') {
    let raw = (match.rawSnapshotScorecard as Partial<ScorecardDTO>) || null;
    if (
      (!raw || !Array.isArray(raw.innings) || raw.innings.length === 0) &&
      match.providerMatchId &&
      match.status !== 'upcoming' &&
      cricketProvider.isConfigured()
    ) {
      try {
        const today = new Date().toISOString().slice(0, 10);
        const syncState = await ProviderSyncState.findOne({
          provider: cricketProvider.name,
          matchId: '__global__',
        });
        const remaining =
          syncState && syncState.date === today
            ? syncState.requestBudget - syncState.requestsUsedToday
            : 100;
        if (remaining >= 10) {
          const providerRaw = await cricketProvider.fetchScorecard(match.providerMatchId);
          const normalized = normalizeCricApiScorecard(providerRaw, {
            matchId: match.matchId,
            currentCycle: match.currentCycle,
            lastSeq: match.lastSeq,
            teams: match.teams,
            inningsScores: match.inningsScores || [],
            resultText: match.resultText ?? null,
          });
          if (normalized) {
            raw = normalized;
            match.rawSnapshotScorecard = normalized;
            await match.save().catch(() => undefined);
          }
          const info = cricketProvider.getLastQuotaInfo();
          if (syncState && info?.hitsToday !== undefined) {
            syncState.date = today;
            syncState.requestsUsedToday = Math.max(syncState.requestsUsedToday, info.hitsToday);
            await syncState.save().catch(() => undefined);
          }
        }
      } catch {
        // Provider unavailable or quota exhausted — return empty snapshot truthfully
      }
    }
    return {
      matchId: match.matchId,
      cycle: match.currentCycle,
      lastSeq: match.lastSeq,
      dataGranularity: 'snapshot_only',
      innings: raw?.innings || [],
      currentBatters: raw?.currentBatters || [],
      currentBowler: raw?.currentBowler || null,
      currentPartnership: null,
      recentDeliveries: [],
      topScorer: raw?.topScorer || null,
      highestWicketTaker: raw?.highestWicketTaker || null,
      target: match.target ?? null,
      runsRequired: match.runsRequired ?? null,
      ballsRemaining: match.ballsRemaining ?? null,
      requiredRunRate: match.requiredRunRate ?? null,
      resultText: match.resultText ?? null,
      updatedAt: (match.lastSyncedAt || match.updatedAt || new Date()).toISOString(),
    };
  }

  const cached = scorecardCache.get(matchId);
  if (cached && cached.seq === match.lastSeq && cached.cycle === match.currentCycle) {
    return cached.data;
  }

  const ballDocs = await Ball.find({ matchId, cycle: match.currentCycle })
    .sort({ seq: 1 })
    .lean();
  const balls = ballDocs.map((b) => toBallDTO(b as unknown as Parameters<typeof toBallDTO>[0]));

  const teamIds = match.teams.map((t: { id: string }) => t.id);
  const playerDocs = await Player.find({ teamId: { $in: teamIds } }).lean();
  const squads: Record<string, { playerId: string; name: string }[]> = {};
  for (const p of playerDocs) {
    if (!squads[p.teamId]) squads[p.teamId] = [];
    squads[p.teamId].push({ playerId: p.playerId, name: p.name });
  }

  const scorecard = computeFullScorecard({
    matchId: match.matchId,
    cycle: match.currentCycle,
    lastSeq: match.lastSeq,
    oversPerInnings: match.oversPerInnings,
    teams: match.teams,
    balls,
    target: match.target ?? null,
    resultText: match.resultText ?? null,
    squads,
  });

  scorecardCache.set(matchId, {
    seq: match.lastSeq,
    cycle: match.currentCycle,
    data: scorecard,
    ts: Date.now(),
  });
  return scorecard;
}

export async function getMatchAnalytics(matchId: string): Promise<AnalyticsDTO> {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
  }

  const cached = analyticsCache.get(matchId);
  if (cached && cached.seq === match.lastSeq && cached.cycle === match.currentCycle) {
    return cached.data;
  }

  const ballDocs = await Ball.find({ matchId, cycle: match.currentCycle })
    .sort({ seq: 1 })
    .lean();
  const balls = ballDocs.map((b) => toBallDTO(b as unknown as Parameters<typeof toBallDTO>[0]));

  const analytics = computeAnalytics({
    matchId: match.matchId,
    cycle: match.currentCycle,
    oversPerInnings: match.oversPerInnings,
    teams: match.teams,
    balls,
    target: match.target ?? null,
  });

  analyticsCache.set(matchId, {
    seq: match.lastSeq,
    cycle: match.currentCycle,
    data: analytics,
    ts: Date.now(),
  });
  return analytics;
}
