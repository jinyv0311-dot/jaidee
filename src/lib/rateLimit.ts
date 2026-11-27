import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAI } from '@ai-sdk/openai';

interface WindowBucket {
  timestamps: number[];
}

const MAX_KEYS = 2000;
const store = new Map<string, WindowBucket>();

function getClientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'anonymous';
}

export function checkRateLimit(
  req: Request,
  scope: string,
  limit: number,
  windowMs: number
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const key = `${scope}:${getClientIp(req)}`;

  // 防止内存无限增长：超过阈值时淘汰最旧的记录
  if (store.size > MAX_KEYS && !store.has(key)) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }

  const bucket = store.get(key) ?? { timestamps: [] };
  const cutoff = now - windowMs;
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= limit) {
    const retryAfterMs = Math.max(1000, bucket.timestamps[0] + windowMs - now);
    store.set(key, bucket);
    return { ok: false, retryAfterSec: Math.ceil(retryAfterMs / 1000) };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);
  return { ok: true };
}

export function rateLimitResponse(retryAfterSec: number): Response {
  return new Response('Too many requests', {
    status: 429,
    headers: { 'Retry-After': String(retryAfterSec) },
  });
}

export function createAIModel(kind: 'main' | 'fast' = 'main') {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return null;

  const provider = process.env.AI_PROVIDER ?? 'anthropic';
  const mainModel = process.env.AI_MODEL ?? 'claude-sonnet-4-6';
  const modelName = kind === 'fast' ? process.env.AI_FAST_MODEL || mainModel : mainModel;
  const baseURL = process.env.AI_BASE_URL;

  return provider === 'openai'
    ? createOpenAI({ apiKey, baseURL })(modelName)
    : createAnthropic({ apiKey, baseURL })(modelName);
}
