import { env, hasRealCricketProvider } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';
import type { CricketDataProvider, NormalizedProviderMatch } from './cricketProvider.interface.js';
import { normalizeCricApiMatch, type CricApiMatchItem } from './providerNormalizer.js';

interface CricApiResponse<T> {
  status?: string;
  reason?: string;
  data?: T;
  info?: {
    hitsToday?: number;
    hitsLimit?: number;
  };
}

/**
 * CricketData.org (CricAPI v1) adapter.
 * Verified endpoints:
 *  - GET /currentMatches?apikey=...&offset=0
 *  - GET /matches?apikey=...&offset=0
 *  - GET /match_info?apikey=...&id=...
 *  - GET /match_scorecard?apikey=...&id=... (fantasyEnabled matches only)
 *  - GET /match_squad?apikey=...&id=... (fantasyEnabled matches only)
 */
export class CricketDataOrgProvider implements CricketDataProvider {
  public readonly name = 'cricketdata';
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs = 10_000;

  constructor(apiKey = env.CRICKET_API_KEY, baseUrl = env.CRICKET_API_BASE_URL) {
    this.apiKey = apiKey.trim();
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  public isConfigured(): boolean {
    return this.apiKey.length > 0 && hasRealCricketProvider();
  }

  private async request<T>(path: string, params: Record<string, string> = {}): Promise<CricApiResponse<T>> {
    if (!this.apiKey) {
      throw new Error('CRICKET_API_KEY is not configured');
    }
    const url = new URL(`${this.baseUrl}${path}`);
    url.searchParams.set('apikey', this.apiKey);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (res.status === 429) {
        const retryAfter = res.headers.get('retry-after');
        const err = new Error(`Provider rate limited (429)${retryAfter ? ` retry-after=${retryAfter}` : ''}`);
        (err as Error & { status?: number; retryAfter?: string | null }).status = 429;
        (err as Error & { status?: number; retryAfter?: string | null }).retryAfter = retryAfter;
        throw err;
      }

      if (!res.ok) {
        throw new Error(`CricketData HTTP ${res.status}`);
      }

      const body = (await res.json()) as CricApiResponse<T>;
      if (body.status === 'failure') {
        throw new Error(`CricketData failure: ${body.reason || 'unknown provider error'}`);
      }
      return body;
    } finally {
      clearTimeout(timer);
    }
  }

  public async fetchCurrentMatches(): Promise<NormalizedProviderMatch[]> {
    const res = await this.request<CricApiMatchItem[]>('/currentMatches', { offset: '0' });
    const items = Array.isArray(res.data) ? res.data : [];
    const normalized: NormalizedProviderMatch[] = [];
    for (const item of items) {
      const m = normalizeCricApiMatch(item);
      if (m) normalized.push(m);
    }
    logger.info('Fetched current matches from CricketData', {
      count: normalized.length,
      hitsToday: res.info?.hitsToday,
      hitsLimit: res.info?.hitsLimit,
    });
    return normalized;
  }

  public async fetchFixtures(): Promise<NormalizedProviderMatch[]> {
    const res = await this.request<CricApiMatchItem[]>('/matches', { offset: '0' });
    const items = Array.isArray(res.data) ? res.data : [];
    return items
      .map((item) => normalizeCricApiMatch(item))
      .filter((m): m is NormalizedProviderMatch => m !== null);
  }

  public async fetchMatchDetails(providerMatchId: string): Promise<NormalizedProviderMatch | null> {
    const res = await this.request<CricApiMatchItem>('/match_info', { id: providerMatchId });
    if (!res.data) return null;
    return normalizeCricApiMatch(res.data);
  }

  public async fetchScorecard(providerMatchId: string): Promise<unknown | null> {
    const res = await this.request<unknown>('/match_scorecard', { id: providerMatchId });
    return res.data ?? null;
  }

  public async fetchSquads(providerMatchId: string): Promise<unknown | null> {
    try {
      const res = await this.request<unknown>('/match_squad', { id: providerMatchId });
      return res.data ?? null;
    } catch {
      return null;
    }
  }
}

export const cricketProvider = new CricketDataOrgProvider();
