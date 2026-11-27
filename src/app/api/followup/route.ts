import { streamText } from 'ai';
import { cardName } from '@/lib/cardName';
import { detectCrisis } from '@/lib/crisis';
import { checkRateLimit, createAIModel, rateLimitResponse } from '@/lib/rateLimit';
import type { ConversationMessage, DrawnCard, Locale, Tone } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 45;

const VALID_TONES = new Set<Tone>(['gentle', 'blunt']);
const VALID_LOCALES = new Set<Locale>(['th', 'zh']);

interface FollowupBody {
  question: string;
  topicText: string;
  messages: ConversationMessage[];
  currentCards: DrawnCard[];
  tone: Tone;
  locale: Locale;
}

function systemPrompt(locale: Locale, tone: Tone): string {
  if (locale === 'th') {
    const toneLine =
      tone === 'blunt'
        ? 'น้ำเสียงตรงไปตรงมา คมชัด ชี้จุดที่หลบเลี่ยง แต่ยังอบอุ่นและไม่ตัดสินหรือดูถูกผู้ใช้'
        : 'น้ำเสียงอ่อนโยน รับฟัง แต่ชัดเจน ไม่ปลอบแบบลอยๆ';
    return `คุณคือนักอ่านไพ่ที่อบอุ่น กำลังสนทนาต่อเนื่องเกี่ยวกับเรื่องเดียวกัน
ใช้บริบทเดิม ไพ่ที่เปิดแล้ว และบทสนทนาก่อนหน้าเพื่อตอบคำถามล่าสุดโดยตรง ห้ามสุ่มหรืออ้างไพ่ใบใหม่เอง
ตอบ 1-3 ย่อหน้า กระชับ เป็นธรรมชาติ และไม่พูดซ้ำคำอ่านเดิมทั้งหมด ห้ามใช้ Markdown
${toneLine}
ไพ่ให้มุมมองเพื่อการไตร่ตรอง ไม่ใช่คำทำนายตายตัว ห้ามคำแนะนำด้านการแพทย์ กฎหมาย หรือการเงิน`;
  }
  return `你是一位有温度的塔罗解读者，正在围绕同一件事继续对话。
请结合最初情景、已经翻开的牌和此前对话，直接回答用户最新的追问。不得自行声称抽到了新牌。
回答控制在 1-3 个自然段，口语、清楚、有承接，不要重复整篇首次解读。不要使用 Markdown 标题、星号或加粗语法。
${tone === 'blunt' ? '语气直球犀利、嘴硬心软，敢点破逃避点，但绝不攻击或羞辱用户。' : '语气温和包容，但给真实洞察，不要空泛安慰。'}
牌只提供理解与反思视角，不做绝对预测，不提供医疗、法律或财务建议。`;
}

function cardsText(cards: DrawnCard[], locale: Locale): string {
  return cards
    .map((item) => {
      const orientation = item.reversed
        ? locale === 'th'
          ? 'กลับหัว'
          : '逆位'
        : locale === 'th'
          ? 'หงาย'
          : '正位';
      const localized = cardName(item.card, locale);
      return `${item.positionLabel ? `${item.positionLabel}: ` : ''}${localized} (${orientation})`;
    })
    .join(locale === 'th' ? ', ' : '、');
}

function userPrompt(body: FollowupBody): string {
  const messages = body.messages.slice(-12).map((message) => {
    const speaker =
      body.locale === 'th'
        ? message.role === 'user'
          ? 'ผู้ใช้'
          : 'ผู้อ่านไพ่'
        : message.role === 'user'
          ? '用户'
          : '解读者';
    const attachedCards = message.cards?.length
      ? `\n${body.locale === 'th' ? 'ไพ่ครั้งนั้น' : '该轮牌面'}: ${cardsText(message.cards, body.locale)}`
      : '';
    return `${speaker}: ${String(message.text ?? '').slice(0, 1400)}${attachedCards}`;
  });

  return body.locale === 'th'
    ? `บริบทตั้งต้น: ${body.topicText.slice(0, 500)}
ไพ่ชุดล่าสุด: ${cardsText(body.currentCards, body.locale)}

บทสนทนาก่อนหน้า:
${messages.join('\n\n')}

คำถามล่าสุด: ${body.question}`
    : `最初情景：${body.topicText.slice(0, 500)}
当前牌面：${cardsText(body.currentCards, body.locale)}

此前对话：
${messages.join('\n\n')}

用户最新追问：${body.question}`;
}

export async function POST(req: Request) {
  const rl = checkRateLimit(req, 'followup', 24, 5 * 60 * 1000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);

  const model = createAIModel('main');
  if (!model) return new Response('AI not configured', { status: 500 });

  let body: FollowupBody;
  try {
    body = (await req.json()) as FollowupBody;
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const question = body.question?.trim();
  if (!question || question.length > 500) return new Response('Invalid question', { status: 400 });
  if (!body.topicText?.trim() || !Array.isArray(body.messages) || !Array.isArray(body.currentCards) || body.currentCards.length === 0 || body.currentCards.length > 3) {
    return new Response('Missing context', { status: 400 });
  }
  // 服务端限制会话追问总轮数，防止绕过前端 MAX_SESSION_FOLLOWUPS
  const userFollowupCount = body.messages.filter((m) => m.role === 'user').length;
  if (userFollowupCount > 12) {
    return new Response('Session turn limit exceeded', { status: 429 });
  }

  if (detectCrisis(question) || detectCrisis(body.topicText)) {
    return new Response('CRISIS_DETECTED', { status: 422 });
  }

  const tone: Tone = VALID_TONES.has(body.tone) ? body.tone : 'gentle';
  const locale: Locale = VALID_LOCALES.has(body.locale) ? body.locale : 'th';

  try {
    const result = streamText({
      model,
      maxRetries: 1,
      maxOutputTokens: 650,
      temperature: 0.75,
      system: systemPrompt(locale, tone),
      prompt: userPrompt({ ...body, question, tone, locale }),
    });

    return result.toTextStreamResponse();
  } catch {
    return new Response('AI error', { status: 502 });
  }
}
