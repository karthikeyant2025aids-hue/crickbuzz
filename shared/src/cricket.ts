import type { PredictionBucket } from './types.js';

export const PREDICTION_BUCKETS: PredictionBucket[] = ['0-5', '6-10', '11+'];

/**
 * Converts legal balls into cricket overs notation.
 * Example: 27 legal balls => "4.3" (4 completed overs and 3 balls).
 */
export function formatOvers(legalBalls: number): string {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const completedOvers = Math.floor(safeBalls / 6);
  const remBalls = safeBalls % 6;
  return `${completedOvers}.${remBalls}`;
}

/**
 * Calculates run rate using legal deliveries. Returns 0 when 0 legal balls bowled.
 */
export function calculateRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

/**
 * Calculates strike rate (runs per 100 balls). Returns 0 when 0 balls faced.
 */
export function calculateStrikeRate(runs: number, ballsFaced: number): number {
  if (ballsFaced <= 0) return 0;
  return Number(((runs * 100) / ballsFaced).toFixed(2));
}

/**
 * Calculates economy rate (runs conceded per over). Returns 0 when 0 legal balls bowled.
 */
export function calculateEconomy(runsConceded: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runsConceded * 6) / legalBalls).toFixed(2));
}

/**
 * Maps actual runs scored in an over (including extras) to a prediction bucket.
 */
export function getRunsBucket(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

/**
 * Scores a prediction against the actual bucket.
 * Exact bucket: 10 points. Adjacent bucket: 3 points. Non-adjacent: 0 points.
 */
export function scorePredictionBucket(
  predicted: PredictionBucket,
  actual: PredictionBucket
): number {
  const pIdx = PREDICTION_BUCKETS.indexOf(predicted);
  const aIdx = PREDICTION_BUCKETS.indexOf(actual);
  if (pIdx === -1 || aIdx === -1) return 0;
  const diff = Math.abs(pIdx - aIdx);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}
