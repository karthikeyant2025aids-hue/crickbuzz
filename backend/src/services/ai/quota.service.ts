import { env } from '../../config/env.js';
import { AIUsage } from '../../models/AIUsage.js';
import type { AIFeature } from './aiProvider.interface.js';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function canConsumeAIQuota(feature?: AIFeature): Promise<boolean> {
  const today = todayKey();
  const rows = await AIUsage.find({ date: today }).select('requestCount').lean();
  const totalToday = rows.reduce((sum, r) => sum + (r.requestCount || 0), 0);
  // Reserve 25% of daily budget strictly for interactive features (chat moderation & ask_match)
  // so background commentary/summary ticks can never starve fan chat moderation!
  const isBackground = feature === 'commentary' || feature === 'summary';
  const effectiveCap = isBackground
    ? Math.floor(env.AI_DAILY_REQUEST_BUDGET * 0.75)
    : env.AI_DAILY_REQUEST_BUDGET;
  return totalToday < effectiveCap;
}

export async function recordAIUsage(params: {
  feature: AIFeature;
  provider: string;
  success: boolean;
  tokenUsage?: number;
  status?: string;
}): Promise<void> {
  const today = todayKey();
  const isLocalSkip = params.status === 'quota_exhausted';
  await AIUsage.findOneAndUpdate(
    { date: today, feature: params.feature, provider: params.provider },
    {
      $inc: {
        requestCount: isLocalSkip ? 0 : 1,
        successCount: params.success ? 1 : 0,
        failureCount: !params.success && !isLocalSkip ? 1 : 0,
        tokenUsage: params.tokenUsage ?? 0,
      },
      $set: { status: params.status || (params.success ? 'ok' : 'error') },
    },
    { upsert: true }
  ).catch(() => undefined);
}

export async function getAIUsageSummary() {
  const today = todayKey();
  const rows = await AIUsage.find({ date: today }).lean();
  const totalRequests = rows.reduce((s, r) => s + (r.requestCount || 0), 0);
  const totalTokens = rows.reduce((s, r) => s + (r.tokenUsage || 0), 0);
  return {
    date: today,
    dailyBudget: env.AI_DAILY_REQUEST_BUDGET,
    requestsUsedToday: totalRequests,
    remainingBudget: Math.max(0, env.AI_DAILY_REQUEST_BUDGET - totalRequests),
    totalTokensToday: totalTokens,
    byFeature: rows.map((r) => ({
      feature: r.feature,
      provider: r.provider,
      requestCount: r.requestCount,
      successCount: r.successCount,
      failureCount: r.failureCount,
      tokenUsage: r.tokenUsage,
      status: r.status,
    })),
  };
}
