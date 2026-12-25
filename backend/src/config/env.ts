import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_ENV !== 'test' && process.env.VITEST !== 'true') {
  dotenv.config();
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().default(''),
  JWT_SECRET: z.string().default(''),
  JWT_EXPIRES_IN: z.string().default('7d'),
  SIMULATOR_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v.toLowerCase() !== 'false' && v !== '0'),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(500).max(60000).default(3000),
  ADMIN_EMAIL: z.string().default(''),
  ADMIN_PASSWORD: z.string().default(''),
  ADMIN_NAME: z.string().default('Krikbuzz Admin'),
  CRICKET_PROVIDER: z.string().default('cricketdata'),
  CRICKET_API_KEY: z.string().default(''),
  CRICKET_API_BASE_URL: z.string().default('https://api.cricapi.com/v1'),
  CRICKET_POLL_INTERVAL_MS: z.coerce.number().int().min(30000).max(3600000).default(180000),
  CRICKET_DAILY_REQUEST_BUDGET: z.coerce.number().int().min(1).max(100000).default(80),
  AI_PROVIDER: z.enum(['gemini', 'groq']).default('gemini'),
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GROQ_API_KEY: z.string().default(''),
  GROQ_MODEL: z.string().default('llama-3.1-8b-instant'),
  AI_DAILY_REQUEST_BUDGET: z.coerce.number().int().min(1).max(100000).default(200),
  REDIS_URL: z.string().default(''),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

const raw = parsed.data;

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  allowedOrigins: raw.CLIENT_URL.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  jwtSecret:
    raw.JWT_SECRET && raw.JWT_SECRET.length >= 16
      ? raw.JWT_SECRET
      : raw.NODE_ENV === 'production'
        ? (() => {
            throw new Error('JWT_SECRET must be set (min 16 chars) in production');
          })()
        : 'dev-insecure-jwt-secret-change-in-production',
};

export function hasRealCricketProvider(): boolean {
  return Boolean(env.CRICKET_API_KEY && env.CRICKET_API_KEY.trim().length > 0);
}

export function hasAIProvider(): boolean {
  if (env.AI_PROVIDER === 'groq') {
    return Boolean(env.GROQ_API_KEY && env.GROQ_API_KEY.trim().length > 0);
  }
  return Boolean(
    (env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0) ||
      (env.GROQ_API_KEY && env.GROQ_API_KEY.trim().length > 0)
  );
}
