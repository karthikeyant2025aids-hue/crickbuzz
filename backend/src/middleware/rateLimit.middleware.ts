import rateLimit from 'express-rate-limit';
import { formatErrorResponse } from '../utils/errors.js';

export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: formatErrorResponse('RATE_LIMITED', 'Too many requests, please try again shortly'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: formatErrorResponse('RATE_LIMITED', 'Too many authentication attempts, please wait'),
});

// Strict chat limit: max 5 messages per 10 seconds per authenticated user
const userChatBuckets = new Map<string, number[]>();

export function checkChatRateLimit(userId: string): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const windowMs = 10_000;
  const maxMsgs = 5;
  const existing = (userChatBuckets.get(userId) || []).filter((ts) => now - ts < windowMs);
  if (existing.length >= maxMsgs) {
    const retryAfterMs = Math.max(250, windowMs - (now - existing[0]));
    userChatBuckets.set(userId, existing);
    return { allowed: false, retryAfterMs };
  }
  existing.push(now);
  userChatBuckets.set(userId, existing);
  return { allowed: true, retryAfterMs: 0 };
}

export function resetChatRateLimit(userId?: string): void {
  if (userId) userChatBuckets.delete(userId);
  else userChatBuckets.clear();
}

// Per-user reaction rate limit: 15 per 10 seconds
const userReactionBuckets = new Map<string, number[]>();

export function checkReactionRateLimit(userId: string): boolean {
  const now = Date.now();
  const windowMs = 10_000;
  const existing = (userReactionBuckets.get(userId) || []).filter((ts) => now - ts < windowMs);
  if (existing.length >= 15) return false;
  existing.push(now);
  userReactionBuckets.set(userId, existing);
  return true;
}

// Per-user AI question rate limit: 12 per minute
const userAiBuckets = new Map<string, number[]>();

export function checkAiRateLimit(userKey: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const existing = (userAiBuckets.get(userKey) || []).filter((ts) => now - ts < windowMs);
  if (existing.length >= 12) return false;
  existing.push(now);
  userAiBuckets.set(userKey, existing);
  return true;
}
