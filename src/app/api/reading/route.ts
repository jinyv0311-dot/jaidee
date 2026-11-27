import { streamText } from 'ai';
import { getSystemPrompt, getUserPrompt } from '@/lib/ai';
import { detectCrisis } from '@/lib/crisis';
import { VALID_MOODS } from '@/lib/moods';
import { checkRateLimit, createAIModel, rateLimitResponse } from '@/lib/rateLimit';
import { SPREADS, getSpread } from '@/lib/spreads';
import type { Tone, Locale, MoodKey, SpreadKey, DrawnCard, ReadingHistoryItem } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 45;

const VALID_TONES = new Set<Tone>(['gentle', 'blunt']);
const VALID_LOCALES = new Set<Locale>(['th', 'zh']);

interface ReadingBody {
  spreadKey: SpreadKey;
  ventText: string;
  drawn: DrawnCard[];
  tone: Tone;
  locale: Locale;
  mood?: MoodKey | null;
  topicText?: string;
  readingHistory?: ReadingHistoryItem[];
}

function fallbackVentText(spreadKey: SpreadKey, locale: Locale): string {
  if (spreadKey !== 'daily') return '';
  return locale === 'th'
    ? 'ผู้ใช้ไม่ได้มีคำถามเฉพาะ แค่อยากจับไพ่ดูพลังและคำแนะนำของวันนี้'
    : '用户没有具体问题，只想抽一张今日牌，看看今天的能量和提醒。';
}

export async function POST(req: Request) {
  const rl = checkRateLimit(req, 'reading', 15, 5 * 60 * 1000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);

  const model = createAIModel('main');
  const maxTokens = Number(process.env.AI_MAX_TOKENS ?? 512);
  if (!model) return new Response('AI not configured', { status: 500 });

  let body: ReadingBody;
  try {
    body = (await req.json()) as ReadingBody;
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const { spreadKey, ventText, drawn } = body;
  const tone: Tone = VALID_TONES.has(body.tone) ? body.tone : 'gentle';
  const locale: Locale = VALID_LOCALES.has(body.locale) ? body.locale : 'th';
  const mood: MoodKey | null = body.mood && VALID_MOODS.has(body.mood) ? body.mood : null;
  const readingHistory = Array.isArray(body.readingHistory) ? body.readingHistory.slice(-4) : [];

  if (!spreadKey || !(spreadKey in SPREADS)) {
    return new Response('Invalid spread', { status: 400 });
  }
  const spread = getSpread(spreadKey);
  if (!Array.isArray(drawn) || drawn.length === 0 || drawn.length > spread.count) {
    return new Response('Invalid cards', { status: 400 });
  }

  // 服务端二次危机防线：防止绕过前端直接向大模型发送危机用语
  if (detectCrisis(ventText ?? '') || detectCrisis(body.topicText ?? '')) {
    return new Response('CRISIS_DETECTED', { status: 422 });
  }

  const layout = spread.layout;
  const normalizedVentText = ventText?.trim() || fallbackVentText(spreadKey, locale);
  const normalizedTopicText = body.topicText?.trim();
  if (!normalizedVentText) return new Response('Empty input', { status: 400 });
  if (normalizedVentText.length > 500) return new Response('Input too long', { status: 413 });
  if (normalizedTopicText && normalizedTopicText.length > 500) {
    return new Response('Topic input too long', { status: 413 });
  }

  // 多张解读更长，放宽 token
  const outTokens = layout === 'single' ? maxTokens : Math.max(maxTokens, 1200);

  try {
    const result = streamText({
      model,
      maxRetries: 1,
      maxOutputTokens: outTokens,
      temperature: 0.8,
      system: getSystemPrompt(layout, tone, locale),
      prompt: getUserPrompt(
        layout,
        spreadKey,
        normalizedVentText,
        drawn,
        locale,
        normalizedTopicText,
        readingHistory,
        mood
      ),
    });
    return result.toTextStreamResponse();
  } catch {
    return new Response('AI error', { status: 502 });
  }
}
