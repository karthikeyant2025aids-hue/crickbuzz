import type {
  AnalyticsDTO,
  BallDTO,
  CommentaryEntryDTO,
  MatchDTO,
  MatchInsightDTO,
  MatchVideosResponseDTO,
  ScorecardDTO,
} from '@krikbuzz/shared';
import { api } from './api';

const SCORECARD_CACHE_PREFIX = 'krikbuzz_sc_';

export const matchService = {
  async list(params?: {
    status?: string;
    format?: string;
    source?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const { data } = await api.get<{
      matches: MatchDTO[];
      pagination: { page: number; limit: number; total: number; pages: number };
      provider: { name: string; configured: boolean; status: string; note: string };
    }>('/matches', { params });
    return data;
  },

  async getById(matchId: string) {
    const { data } = await api.get<{ match: MatchDTO; viewers: number }>(`/matches/${matchId}`);
    return data;
  },

  async getBalls(matchId: string, since = 0, limit = 500) {
    const { data } = await api.get<{ balls: BallDTO[] }>(`/matches/${matchId}/balls`, {
      params: { since, limit },
    });
    return data.balls;
  },

  async getScorecard(matchId: string): Promise<{ scorecard: ScorecardDTO; fromOfflineCache?: boolean }> {
    try {
      const { data } = await api.get<{ scorecard: ScorecardDTO }>(`/matches/${matchId}/scorecard`);
      try {
        localStorage.setItem(
          SCORECARD_CACHE_PREFIX + matchId,
          JSON.stringify({ scorecard: data.scorecard, cachedAt: new Date().toISOString() })
        );
      } catch {
        // ignore quota errors
      }
      return { scorecard: data.scorecard, fromOfflineCache: false };
    } catch (err) {
      try {
        const raw = localStorage.getItem(SCORECARD_CACHE_PREFIX + matchId);
        if (raw) {
          const parsed = JSON.parse(raw) as { scorecard: ScorecardDTO };
          return { scorecard: parsed.scorecard, fromOfflineCache: true };
        }
      } catch {
        // ignore
      }
      throw err;
    }
  },

  async getAnalytics(matchId: string) {
    const { data } = await api.get<{ analytics: AnalyticsDTO }>(`/matches/${matchId}/analytics`);
    return data.analytics;
  },

  async getCommentary(matchId: string, filter = 'all', beforeSeq?: number, limit = 40) {
    const { data } = await api.get<{ commentary: CommentaryEntryDTO[] }>(
      `/matches/${matchId}/commentary`,
      { params: { filter, beforeSeq, limit } }
    );
    return data.commentary;
  },

  async getInsights(matchId: string) {
    const { data } = await api.get<{ insights: MatchInsightDTO[] }>(`/matches/${matchId}/insights`);
    return data.insights;
  },

  async getVideos(matchId: string, region?: string) {
    const { data } = await api.get<MatchVideosResponseDTO>(`/matches/${matchId}/videos`, {
      params: region ? { region } : undefined,
    });
    return data;
  },

  async simulate(matchId: string, action: 'start' | 'pause' | 'resume' | 'status', intervalMs?: number) {
    const { data } = await api.post(`/matches/${matchId}/simulate`, { action, intervalMs });
    return data.simulator;
  },
};
