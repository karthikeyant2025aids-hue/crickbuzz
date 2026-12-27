import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import type { AICompletionRequest, AICompletionResponse, AIProvider } from './aiProvider.interface.js';
import { canConsumeAIQuota, recordAIUsage } from './quota.service.js';

export class GeminiAIProvider implements AIProvider {
  public readonly name = 'gemini';

  public isConfigured(): boolean {
    return Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0);
  }

  public async complete(req: AICompletionRequest): Promise<AICompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('GEMINI_API_KEY not configured');
    }
    const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 6000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: req.userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: req.maxTokens ?? 512,
          },
        }),
      });

      if (!res.ok) {
        throw new Error(`Gemini HTTP ${res.status}`);
      }

      const body = (await res.json()) as {
        candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[];
        usageMetadata?: { totalTokenCount?: number };
      };
      const candidate = body.candidates?.[0];
      if (candidate?.finishReason === 'MAX_TOKENS') {
        throw new Error('Gemini response truncated (MAX_TOKENS)');
      }
      const text = candidate?.content?.parts?.[0]?.text?.trim() || '';
      if (!text) {
        throw new Error('Empty Gemini response');
      }
      return {
        text,
        provider: this.name,
        model,
        tokenUsage: body.usageMetadata?.totalTokenCount ?? 0,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export class GroqAIProvider implements AIProvider {
  public readonly name = 'groq';

  public isConfigured(): boolean {
    return Boolean(env.GROQ_API_KEY && env.GROQ_API_KEY.trim().length > 0);
  }

  public async complete(req: AICompletionRequest): Promise<AICompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('GROQ_API_KEY not configured');
    }
    const model = env.GROQ_MODEL || 'llama-3.1-8b-instant';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 6000);

    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.GROQ_API_KEY}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: req.maxTokens ?? 220,
          messages: [
            { role: 'system', content: req.systemPrompt },
            { role: 'user', content: req.userPrompt },
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(`Groq HTTP ${res.status}`);
      }

      const body = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
        usage?: { total_tokens?: number };
      };
      const text = body.choices?.[0]?.message?.content?.trim() || '';
      if (!text) {
        throw new Error('Empty Groq response');
      }
      return {
        text,
        provider: this.name,
        model,
        tokenUsage: body.usage?.total_tokens ?? 0,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

const geminiProvider = new GeminiAIProvider();
const groqProvider = new GroqAIProvider();

export function getActiveAIProvider(): AIProvider | null {
  if (env.AI_PROVIDER === 'groq' && groqProvider.isConfigured()) return groqProvider;
  if (geminiProvider.isConfigured()) return geminiProvider;
  if (groqProvider.isConfigured()) return groqProvider;
  return null;
}

export async function runAICompletion(
  req: AICompletionRequest
): Promise<AICompletionResponse | null> {
  const provider = getActiveAIProvider();
  if (!provider) return null;

  const hasBudget = await canConsumeAIQuota(req.feature);
  if (!hasBudget) {
    await recordAIUsage({
      feature: req.feature,
      provider: provider.name,
      success: false,
      status: 'quota_exhausted',
    });
    return null;
  }

  try {
    const resp = await provider.complete(req);
    await recordAIUsage({
      feature: req.feature,
      provider: provider.name,
      success: true,
      tokenUsage: resp.tokenUsage,
      status: 'ok',
    });
    return resp;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const safeMsg = rawMsg.replace(/key=[^&\s]+/gi, 'key=[REDACTED]');
    logger.warn('AI completion failed; using deterministic fallback', {
      feature: req.feature,
      provider: provider.name,
      model: env.GEMINI_MODEL,
      error: safeMsg,
    });
    await recordAIUsage({
      feature: req.feature,
      provider: provider.name,
      success: false,
      status: safeMsg.includes('429') ? 'quota_exhausted' : 'error',
    });
    return null;
  }
}
