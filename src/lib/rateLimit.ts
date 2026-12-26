import { streamText } from 'ai';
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

export function createAIModel(kind: 'main' | 'fast' | 'fallback' = 'main') {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return null;

  const provider = process.env.AI_PROVIDER ?? 'anthropic';
  const mainModel = process.env.AI_MODEL ?? 'claude-sonnet-4-6';
  const modelName =
    kind === 'fast'
      ? process.env.AI_FAST_MODEL || mainModel
      : kind === 'fallback'
        ? process.env.AI_FALLBACK_MODEL || null
        : mainModel;
  if (!modelName) return null;
  const baseURL = process.env.AI_BASE_URL;

  return provider === 'openai'
    ? createOpenAI({ apiKey, baseURL })(modelName)
    : createAnthropic({ apiKey, baseURL })(modelName);
}

/**
 * 流式输出并在主模型上游报错/空流时自动无缝切到备用模型（AI_FALLBACK_MODEL），
 * 避免中转站单个模型临时下线导致前端返回 HTTP 200 空内容。
 */
export function streamTextWithFallback(params: {
  maxOutputTokens: number;
  temperature: number;
  system: string;
  prompt: string;
}): Response {
  const primary = createAIModel('main');
  if (!primary) return new Response('AI not configured', { status: 500 });
  const fallback = createAIModel('fallback');

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let emitted = 0;

      const pump = async (model: NonNullable<ReturnType<typeof createAIModel>>) => {
        const result = streamText({
          model,
          maxRetries: 1,
          maxOutputTokens: params.maxOutputTokens,
          temperature: params.temperature,
          system: params.system,
          prompt: params.prompt,
        });
        for await (const chunk of result.textStream) {
          if (chunk) {
            emitted += chunk.length;
            controller.enqueue(encoder.encode(chunk));
          }
        }
      };

      try {
        await pump(primary);
      } catch {
        // 主模型异常且尚未吐出任何字时自动回退备用模型
      }

      if (emitted === 0 && fallback) {
        try {
          await pump(fallback);
        } catch {
          /* 备用也失败则结束流，由前端展示重试 */
        }
      }

      controller.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
